# HABIT known limitations

What the code does not do, does wrongly, or claims without support, as found by a full read of the repository on 2026-10-15. This is the list a researcher needs before planning a study on the platform, and the list a developer works from. Items are grouped by consequence. Branch names refer to `Sawyer-Laboratory/2026-SLab-HABIT`.

## 1. Security and participant data

- **Intake and survey tables are world-readable.** Every shipped row-level security policy is `USING (true)` with no role restriction (the `survey_responses` policies cover insert and select; the others cover everything), and `supabase_disable_rls.sql` turns RLS off on `survey_responses` outright. The anon key ships in the browser bundle, so anyone who loads the site can read every `user_data` row (email, name, age, sex, education, occupation, five opinions), every `exit_surveys` email and every survey, and can write rows. The consent text on `main` promises the opposite ("Your email address will only be used for verification and will not be linked to your responses"). Fix: the policy set in the Setup guide, section 2.3.
- **Email verification can be bypassed.** The signup server action returns the code to the browser on every call; `/api/resend-code` returns it to any caller for any address; the verify page checks the input against a value in `sessionStorage` first. Email ownership is never proved. On serverless hosts the server-side code store is in-process memory and does not survive across instances, which is why the client-side fallback exists.
- **No authentication and no route guards.** Every page is reachable by URL. `/chat/1v1` can be opened without signup or consent. The human-confederate portals bypass everything by design and always name the confederate "Ben".
- **Hardcoded moderator key** `admin123` in client code on the prototype (`main`).
- **No rate limiting, no session management, no encryption beyond TLS**, although the branch README claims all three.

## 2. Research method

- **No study configuration.** There is no condition assignment, counterbalancing, protocol, study id or participant id scheme. Participants pick a room type by hand from `/rooms`.
- **No provenance per message.** Nothing records which persona, model, prompt version or temperature produced a given assistant message. Model names are moving aliases (`gpt-4o`, `gpt-4o-mini`), and the AI SDK is pinned to `latest`.
- **Opinion change is not measured validly.** The in-chat poll on the prototype asks a differently framed question from the intake statement and compares the two; it is stored only in the participant's browser and is visible to the participant. On the branches the poll is not persisted at all; what is stored is the AI side's stance (`room_users.position_data`) and the five intake opinions.
- **No debrief.** The session ends with a post-survey; no debrief page tells the participant the confederate was an AI.
- **Consent has no IRB number, protocol or PI identification.** On `main`, contact addresses in About, Research, Privacy, Terms and the consent text use two different domains, one an explicit placeholder; on `finance` they use one domain, which is still not the sending domain.
- **Confederate tailoring is partly dead.** Persona prompts include "hidden user information", but the demographic keys the chat page reads from `sessionStorage` are written only by the unlinked full intake page, so on the default path the model always sees "Unknown". The 2v1 room crashes on the prototype (`twoVOneRooms` undeclared); it works on the branches.
- **Session timing is inconsistent.** The one-on-one, two-human and two-on-one rooms run 15 minutes; 2vs4, team and Enron run 30; Scotobot runs on a fixed daily clock. Each value is a literal in its page.

## 3. Features claimed but not present

| Claim | Where | Reality |
|---|---|---|
| Data visualization and export | About page | No export; only the participant-facing opinion tracker |
| Configurable AI confederates | About page | Personas are hardcoded in the chat route; name chosen at random |
| Demographic analysis | About page | Collected and stored; nothing analyses it |
| Trust dynamics, trust resilience, repeated interactions | About and Research pages | No trust measure, no repeated sessions, no participant identity across sessions |
| Disclosure and transparency conditions | Research page | None; the prompt forbids disclosure |
| Matching to studies by profile | Research page | None |
| "All moderator actions are logged" | moderator controls | Nothing is logged |
| Rate limiting, secure session management, real-time monitoring | branch README | None of the three exists |
| `npm run type-check` | branch README | Not a script |
| MIT licence "see LICENSE" | both READMEs | No LICENSE file on any development branch; added in this release |
| `cp .env.example .env.local` | branch README | No `.env.example` |
| Digital Ocean hosting | `preview` README and architecture doc | The deployed site ran on Vercel |

## 4. Bugs and fragility

- The build ignores TypeScript and ESLint errors (`next.config.mjs`), so type errors ship.
- `user_data` inserts fail with a 500 when age is "not specified" (null into `NOT NULL`) or an opinion is missing (0 into `CHECK (>= 1)`).
- The Enron retrieval service is a hardcoded hostname on a third-party free tier; if it is gone, Enron sessions degrade to plain chat.
- Neutral (4) intake opinions produce the string "neutrals with this topic" in the prompt; the opener logic gives the confederate the agreeing side for anyone who is not an agreer, so a neutral user is argued with as if they disagreed.
- Two lockfiles on `main` (`package-lock.json`, `pnpm-lock.yaml`); `finance` ships `package-lock.json` only.
- Moderation fails open: if the classifier call errors, the message is treated as safe.
- On `main`, nothing is stored anywhere: transcripts live in `localStorage` for seven days and survey answers go to server logs only.

## 5. Repository state

- `main` in both repositories is the same commit (4085833, 2025-07-10), a prototype. The research platform is `api-configuration` (2026-04-23) and `finance` (same plus two commits: finance page wired to chat, main model from `OPENAI_MODEL` defaulting to `gpt-4o-mini`). `preview` (2026-06-09) is the same line minus the finance page plus an Enron-only demo mode. Anyone cloning a development repository and reading `main` sees the wrong code; in this release `main` is `finance`.
- The schemas for `rooms`, `room_users` and `messages` exist only in the live Supabase project; the repository has no SQL for them. The Setup guide reconstructs them from the code.
- The Vercel project is in the contract engineer's personal account.
- No tests, no CI, no Dockerfile.

## 6. What a study on this platform would need first

1. Replace the RLS policies and move the two status updates to a server route with the service-role key.
2. Make verification real (store codes server-side in the database with expiry; never return them to the browser) or drop the verification step and say so in consent.
3. Add a `sessions` or `conditions` table and a participant id that joins intake, room, messages and survey; log model, persona and prompt version with every assistant message.
4. Persist the in-chat opinion poll and ask the same question as intake.
5. Add a debrief page and bring consent, contacts and domains into line with the protocol.
6. Fast-forward or relabel `main`; add the licence file; add `.env.example`; pin dependencies.
