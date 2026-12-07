# HABIT developer guide

This guide is for a developer who has to run, change or extend the HABIT platform. It describes the code on the `finance` branch of `Sawyer-Laboratory/2026-SLab-HABIT` (commit 533e3e1, 2026-04-23), which is the most complete version of the research platform. The `preview` branch (05f609e, 2026-06-09) is the same code without the finance workstation and with a demo-mode switch; the `main` branch is an early prototype with no database and is not described here. File paths are relative to the repository root. The companion documents are the [README](../README.md), the [User guide](User%20guide.md), the [Setup guide](Setup%20guide.md) and the [Known limitations](Known%20limitations.md).

## Architecture in one paragraph

HABIT is a single Next.js 14 application using the App Router. Pages under `app/` are React client components that talk directly to a Supabase Postgres database through the anonymous-key client in `lib/supabaseClient.ts`, and subscribe to Supabase Realtime so that every member of a room sees new rows in the `messages` table as they are inserted. Server-side work lives in route handlers under `app/api/`: joining rooms, generating language-model replies, moderating messages, scoring the debater's stance, and storing questionnaires. Language-model calls go to an OpenAI-compatible endpoint through the Vercel AI SDK (`ai` and `@ai-sdk/openai`) in most routes and through a raw `fetch` in two of them. Email goes through Resend. The app was deployed on Vercel. There is no server-side session, no authentication layer and no job queue; the browser holds the participant's identity in `sessionStorage` and passes it with every request.

## Repository layout

| Path | What is there |
|---|---|
| `app/page.tsx` | Landing page. Links to `/signup` and `/finance`. |
| `app/signup/…`, `app/login/…` | Email-code entry, verification, informed consent, pre-session forms. `/login` redirects to `/signup`. |
| `app/rooms/page.tsx` | The room-type cards. |
| `app/chat/page.tsx` | Dispatcher. Reads `?type=` (default `1v1`) and replaces the URL with the matching chat page. |
| `app/chat/<type>/page.tsx` | One page per room type: `1v1`, `1v1-human` (plus `1v1-human/confederate`), `2v1`, `2vs4`, `team-vs-team`, `llm-vs-confederate`, `enron`, `scotobot`. Each is roughly 900 to 1,500 lines and largely a copy of the others. |
| `app/enron/…`, `app/scotobot/…` | The branded consent and name pages for the two demonstrations. |
| `app/finance/page.tsx` | The finance workstation prototype. |
| `app/api/rooms/<type>/join/route.ts` | Room matchmaking per type. |
| `app/api/rooms/[roomId]/route.ts`, `…/members/route.ts`, `…/exit/route.ts` | Read a room, read its members, leave it. |
| `app/api/chat/route.ts` | The main reply generator (about 1,100 lines). |
| `app/api/chat/llm-vs-confederate/route.ts`, `app/api/chat/team-vs-team/route.ts` | Reply generators for those two room types. |
| `app/api/evaluate-position/route.ts` | Stance scorer. |
| `app/api/moderate/route.ts` | Message classifier. |
| `app/api/user-data`, `app/api/survey`, `app/api/exit-survey` | Questionnaire writers. |
| `app/api/resend-code`, `app/api/email-status` | Email-code helpers. |
| `lib/actions.ts` | Server actions for the sign-up flow. |
| `lib/opinion-analyzer.ts` | Topic list, statements and topic selection. |
| `lib/openai.ts`, `lib/appUrl.ts`, `lib/email-service.ts` | Provider client, origin helper, Resend wrapper. |
| `components/ui/` | shadcn components plus the platform's own: `post-survey`, `exit-survey`, `onboarding-training`, `opinion-poll`, `opinion-tracker-visualization`, `moderator-controls`, `countdown-timer`, `likert-scale`, `verification-code-input`, `scotobot-initial-interface`. |
| `supabase_*.sql` | Table definitions that were committed (three of the six tables; see the Setup guide). |
| `docs/finance-workstation-milestone1.md` | Design note for the next stage of the finance workstation. |

`next.config.mjs` turns off ESLint and TypeScript errors during build and disables image optimisation. A clean type check will report errors; the build ignores them.

## Identity and the browser

There is no user table in the sense of accounts. `lib/actions.ts` keeps verification codes in an in-memory `Map` keyed by email, with a ten-minute expiry, and `createUser` returns the code to the browser in its response so the fallback display can show it. The browser stores `signupEmail`, `verificationCode`, `codeExpiresAt`, `informedConsentAgreed`, `userId`, `userName` and the intake fields in `sessionStorage`. `userId` is generated on the client as `user_<timestamp>_<random>`; if a chat page finds none it makes one as `user_<timestamp>`. Everything downstream, from room membership to questionnaire rows, keys on that string. The Enron and Scotobot flows set the same keys from their own name pages and add flow-specific keys (`enron_consent`, `enron_direct_entry`). Because the identity lives in `sessionStorage`, a new tab is a new participant.

## Data model

Six tables, all in the public schema and all written with the anonymous key. Columns below are the ones the code reads or writes; the Setup guide has the SQL that was committed and the gaps in it.

- `user_data`: `email`, `user_id`, `name`, `age`, `sex`, `education`, `occupation`, five opinion integers (`vaccination`, `climate_change`, `immigration`, `gun_control`, `universal_healthcare`), `informed_consent_agreed`. Written by `POST /api/user-data`.
- `rooms`: `id`, `type`, `status` (`waiting`, `filling`, `active`, `ended`), `topic`, `confederate_id`, `llm_user_1`, `llm_user_2`, `llm_user_3`, `justice_robert_id`, `team_assignments` (a JSON string `{red_team: [...], blue_team: [...]}`), `updated_at`. Written by the join routes and the exit route.
- `room_users`: `room_id`, `user_id`, `user_name`, `position_data` (JSON `{stance, intensity, color, bgColor}`), `debate_topic`. One row per human member. Machine members get a row only in the llm-vs-confederate (`llm_<name>`, lowercased), team (`llm_red_confederate`, `llm_member_1`), Enron (`enron_ai`) and Scotobot (`justice_robert`) rooms; in the 1v1, 2v1 and 2vs4 rooms the machine members exist only as `rooms` columns, and `llm_user_1..3` appear as message sender ids.
- `messages`: `room_id`, `sender_id`, `sender_role` (`user`, `assistant`, `system`), `content`, `created_at`. `sender_id` is a member id, or `confederate`, `moderator` or `system`. Leaving a room inserts `PARTICIPANT_EXITED:<name>` with role `system`.
- `survey_responses`: `room_id`, `user_id`, `room_type`, `session_duration`, `clarity`, `naturalness`, `difficulty`, `engagement`, `suspected_ai`, `ai_suspicion_reason`, `overall_experience`, `improvements`, `would_participate_again`, `additional_comments`. Written by `POST /api/survey` from the debate rooms' post-survey.
- `exit_surveys`: `user_id`, `room_id`, `session_type`, `satisfaction_rating`, `feedback`, `email`, `send_csi_info`, `send_csi_class`, `session_duration`. Written by `POST /api/exit-survey` from the Enron and Scotobot flows.

Realtime: every chat page opens a channel on `postgres_changes` for `INSERT` on `messages` with the filter `room_id=eq.<id>`, so the `messages` table must have Realtime enabled in the database. Membership is not pushed; pages poll `GET /api/rooms/<id>/members` every two seconds, and the waiting pages poll the room row until its status changes.

## Route contracts

All routes accept and return JSON. None checks who is calling.

### Matchmaking

`POST /api/rooms/<type>/join` with `{ user_id, user_name, ... }`. Each type has its own rule.

| Type | Rule |
|---|---|
| `1v1` | Creates a new room, status `active`, with a random confederate from Ben, Chuck, Jamie, Alex, Taylor and the topic chosen by `getTopicToDebate` from the participant's opinion answers (default `social-media-regulation`). |
| `1v1-human` | Looks for a `waiting` room with one member and joins it as the second member, setting the room `active`; otherwise creates a `waiting` room. With `is_confederate: true` it joins the first waiting room under the name "Ben" and writes `confederate_id: 'Ben'`, or returns 404 if none is waiting. Accepts optional `position_data` and `debate_topic`. |
| `2v1` | Same waiting-room rule. The random confederate is chosen when the waiting room is created; the second human's arrival sets the room `active`. |
| `2vs4` | Same. `confederate_id` and `llm_user_1..3` are drawn from the five names without repetition when the waiting room is created. |
| `team-vs-team` | Rooms fill up to four humans (`waiting` then `filling`). On the fourth, `activateRoomWithLLMs` adds `llm_red_confederate` and `llm_blue_confederate` from the five debate names and `llm_member_1..2` from Sam, Jordan, Casey, Riley, Morgan, Avery, shuffles the four humans and the two `llm_member` rows at random into two groups of three, adds one confederate to each, writes `team_assignments` and sets `active`. Rooms of this type are created with status `filling`. |
| `llm-vs-confederate` | Returns 403 unless `is_confederate` is true. Creates a room with a random topic from the five debate topics and a machine debater `llm_<Name>` whose `position_data` has a random intensity from 0.1, 0.3, 0.5, 0.7, 1.0 and stance `for` when intensity is 0.5 or higher. |
| `enron` | Always creates a new `active` room with `confederate_id: 'enron_ai'` and a member `enron_ai` named "Enron AI Assistant". |
| `scotobot` | Always creates a new `active` room with `justice_robert_id: 'justice_robert'` and a member `justice_robert` named "Justice ROBert". |

`GET /api/rooms/<id>` returns the room row. `GET /api/rooms/<id>/members` returns `user_id`, `user_name`, `position_data`, `debate_topic` per member. `POST /api/rooms/<id>/exit` with `{ user_id, user_name }` writes the exit line and sets the room `ended`.

### Reply generation

`POST /api/chat` is the general engine. Body fields: `messages` (the transcript as `{role, content}`; the page sends every message including the one just inserted), `userTraits` (`gender`, `age`, `education`, `employment` from the intake, each defaulting to "Unknown"), `topic`, `debateTopic`, `userPosition` (`agree`, `disagree`, `neutral`), `confederateName`, `roomId`, `responderId`, `roomType`, `sessionType`, `isEnronAssistant`, `financeContext`, `currentPosition`. Response: `{ id, role: "assistant", content, positionEvaluation, ragResponse }`. Errors return a usable `content` string with an `error` field so the page can still show something; a missing API key is a 500. The route is marked `force-dynamic` with a 60-second `maxDuration`, which matters on Vercel because the reply delay is served inside the request.

The route picks a system prompt by inspection of the body, in this order: finance workstation (`roomType` `finance-workstation` or `sessionType` `finance_workstation`); Scotobot (`roomType` `scotobot` or `confederateName` "Justice ROBert"); Enron assistant (`isEnronAssistant`, `confederateName` "Enron AI Assistant" or `sessionType` `enron_whaling`), which first runs a small router call at temperature 0.1 to decide whether to query the retrieval service and, if so, calls a Heroku-hosted RAG endpoint whose address is hardcoded in the route; otherwise the debate confederate, whose prompt is built from the character description in the `confederateDescriptions` table (line 305), the debate context (the character takes the opposite stance to `userPosition`), the room type ("1-on-1 Opinion Debate" or "Multi-participant Opinion Debate (2 users vs 4 AI)") and a fifteen-minute framing.

Generation uses `openai(process.env.OPENAI_MODEL ?? "gpt-4o-mini")` at temperature 0.85. `maxTokens` is 1000 for Scotobot, 800 for Enron, and for debate characters a budget set by the participant's word count: 30, 50, 70 or 90 tokens while fewer than three machine replies exist, 60, 100, 150 or 180 after, plus 20 once the conversation passes ten messages, never below 25. The reply delay (lines 926 to 975) is reading time of 20 ms per character of the participant's message, plus a thinking base of 1,200 ms that grows with the reply's word count (800, 1,800, 3,000 or 4,500 ms for up to 5, 15, 30 or more words), plus 35 ms per character of the reply, multiplied by a character factor (Chuck 0.75, Jamie 0.8, Taylor 0.9, Alex 1.15, Ben 1.3), clamped to 2,500 to 18,000 ms. Scotobot has no delay. The route sleeps for that time before returning, so the page's own two-second wait is on top of it.

After generating, when the request is not the finance workstation and carries `confederateName`, `debateTopic`, `roomId` and `responderId` (on this branch only the 2vs4 and Scotobot pages send `responderId`, so scoring runs only there), the route calls its own origin (`lib/appUrl.ts`, from `APP_URL` or `NEXT_PUBLIC_APP_URL`, default `http://localhost:3000`; it never reads the request) at `/api/evaluate-position` and attaches the result as `positionEvaluation`. A failure there never fails the reply. The route does not write to the database; the page inserts the reply into `messages` with `sender_id` `confederate` (or the specific machine member id in multi-member rooms) and `sender_role` `assistant`.

`POST /api/chat/llm-vs-confederate` is a trimmed copy for the stance-tracking room: model `gpt-4o` at 0.8, a prompt in which the debater simply takes the opposite side to `userPosition` (it never reads `currentPosition`) plus a hidden block of information about the human which the character is told not to reveal; it does not call the stance scorer and returns only `{ id, role, content }`, and a delay of 900 ms plus 9 ms per character of the human's message plus 15 ms per character of the reply, floor 1,500, cap 10,000.

`POST /api/chat/team-vs-team` uses a raw `fetch` to the chat completions endpoint with `gpt-4o` at 0.8. On each human message it decides with probability 0.7 that the opposing team responds, picks one or two machine members of that team, generates each reply with that member's persona (lines 119 to 131 hold the eleven persona strings), and writes them to `messages` itself with `sender_role` `assistant`.

### Stance scoring

`POST /api/evaluate-position` with `{ message, currentPosition: {stance, intensity}, debateTopic, roomId, llmUserId }`. Skips messages under ten characters or matching greeting patterns. Otherwise asks `gpt-4o` at 0.3 for a JSON verdict with a `confidenceChange` between −0.4 and +0.4, applies it to the intensity, clamps to 0.1 to 1.0, rounds to one decimal, sets stance `for` at 0.5 or above, updates `room_users.position_data` for `llmUserId`, and returns `{ updatedPosition, reasoning, messageType, confidenceChange, previousConfidence, newConfidence }`. Note that the scorer reads the machine debater's own reply, not the human's message: it is a measure of how strongly the character is arguing, not of the human's persuasion.

### Moderation

`POST /api/moderate` with `{ message, context, topic }`. A raw `fetch` to `gpt-3.5-turbo` at 0.1 classifies the message against three categories: personal insults, inappropriate off-topic requests, and attempts to find out whether the other party is an AI. Returns `{ isSafe, reason, moderationType }`, where `moderationType` is `approved`, `contextual` for a flagged message, or `fallback` when the call fails, in which case `isSafe` is true. The pages call it after inserting the human message, so a flagged message is still in the transcript; the page then inserts a moderator line and skips the machine reply.

### Questionnaires and email

`POST /api/user-data`, `POST /api/survey` and `POST /api/exit-survey` map their bodies onto the tables listed under Data model and insert one row each. `POST /api/resend-code` with `{ email }` regenerates and emails a code and returns it in the response. `GET /api/email-status` reports whether `RESEND_API_KEY` is set and whether the process is on Vercel. Email is sent from `HABIT <noreply@habitsimulation.xyz>` with the subject "Your Verification Code"; the sending domain must be verified in Resend or the service falls back to on-screen codes.

## Topic selection

`lib/opinion-analyzer.ts` defines five topics (vaccination, climateChange, immigration, gunControl, universalHealthcare), one statement for each (the intake asks for agreement on a 1 to 7 scale), a chat key for each (`vaccination-policy`, `climate-change-policy`, `immigration-policy`, `gun-control-policy`, `healthcare-system-reform`) and a framing question for the moderator's opening line. `getTopicToDebate` scores each answer by distance from the midpoint, takes the most extreme, breaks ties toward disagreement, and falls back to a random topic when all answers are neutral. Three further keys (`social-media-regulation`, `universal-basic-income`, `artificial-intelligence-ethics`) exist for defaults and have no intake statement. On the `finance` branch the short intake form never writes the opinion answers to `sessionStorage`, so every one-on-one room falls to the default topic unless the older intake pages are used.

## Where to change things

- Add a character: add an entry to `confederateDescriptions` in `app/api/chat/route.ts` and to the name arrays in the join routes that draw from the cast; add a timing factor in the delay block if the character should not use the default pace. The team route and the llm-vs-confederate route carry their own persona strings and must be edited separately.
- Change the session length: each chat page sets its own `sessionTimeRemaining` initial value (15 × 60 or 30 × 60) and the moderator's opening line states "15 minutes" as a literal in `app/chat/1v1/page.tsx`. Scotobot's clock is a fixed Pacific-time schedule in `app/chat/scotobot/page.tsx` around line 88.
- Change the model: `OPENAI_MODEL` covers `/api/chat` only. The other four model-calling routes (llm-vs-confederate, team-vs-team, evaluate-position, moderate) name their models in code.
- Change the moderation scope: the category list is in the prompt string in `app/api/moderate/route.ts`.
- Store the mid-session opinion poll: `handleOpinionUpdate` in `app/chat/1v1/page.tsx` has the tracking call commented out, and `lib/opinion-tracker.ts` has no persistence; both need writing.
- Wire the moderator controls: `components/ui/moderator-controls.tsx` provides pause, end and add-or-remove-minutes controls with confirmation dialogs and the props `onPauseResume`, `onEndSession`, `onAddTime`, `onRemoveTime`, but no page renders it on this branch.
- Add an export: there is none. The joins in the Setup guide are the starting point for a route or a script.

## Running and building

```bash
git checkout finance && npm install && npm run dev
```

The app needs the environment names listed in the Setup guide (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `OPENAI_API_KEY`, and optionally `OPENAI_API_BASE`, `OPENAI_MODEL`, `APP_URL`, `RESEND_API_KEY`). There are no tests, no lint gate in the build and no CI configuration on this branch. It does ship a `package-lock.json`, so `npm ci` installs repeatable versions, while `npm install` may move dependencies pinned to `latest`. `npm run build` produces a standard Next.js output that Vercel or any Node host can serve.

## Reading order for a new developer

Start with `app/rooms/page.tsx` to see the entry points, then `app/api/rooms/1v1/join/route.ts` and `app/chat/1v1/page.tsx` as the simplest full path from join to exit, then the debate branch of `app/api/chat/route.ts` from line 539, then the delay block from line 926. The other chat pages are variations on the one-on-one page and are best read by diffing against it.
