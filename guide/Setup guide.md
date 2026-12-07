# HABIT setup guide

How to stand up a copy of the HABIT platform from the source code: the accounts you need, the configuration the app reads, the database schema, and how to run it locally and in production. The first half is general, because any platform of this shape (a Next.js app over a hosted Postgres with an LLM provider and a transactional-email provider) is set up the same way. The second half is the HABIT specifics, with our Supabase schema as the worked example.

This guide is written against the `finance` branch of `Sawyer-Laboratory/2026-SLab-HABIT` (head 533e3e1, 2026-04) and the `preview` branch (head 05f609e, 2026-06-09) for demo mode; both are copied into the public release, `Sawyer-Laboratory/SawyerLab-HABIT`, under the same branch names. The development repository's `main` branch is a July 2025 prototype with no database and is not what this guide describes.

No secret appears in this guide. Every configuration value is given by name only; the values live in your own provider dashboards and in a local `.env.local` file that is never committed.

---

## Part 1: the general shape

A platform like HABIT has four moving parts, each a managed service you sign up for separately:

1. **An application host** that builds and runs the Next.js app and holds its environment variables. HABIT was deployed on Vercel; the `preview` branch's docs describe Digital Ocean instead. Any host that runs `next build` and `next start` on Node 18 or later works.
2. **A Postgres database with a realtime channel**, used both from the server (API routes) and directly from the browser. HABIT uses Supabase, which bundles Postgres, a REST layer, realtime change feeds and row-level security.
3. **An LLM provider** behind an OpenAI-compatible chat-completions endpoint. HABIT calls OpenAI models through the Vercel AI SDK and, in two routes, through raw `fetch`. The base URL is configurable, so a proxy or another OpenAI-compatible provider can be substituted.
4. **A transactional email sender** for the signup verification code. HABIT uses Resend with a verified sending domain. Without it the app falls back to showing the code on screen.

The usual order of work is: create the database project and apply the schema; create the email sender and verify a domain; obtain an LLM key; put all the names and values into `.env.local`; run locally; then copy the same names into the host's environment settings and deploy.

### 1.1 How configuration reaches the app

Next.js reads environment variables at build and run time. Names prefixed `NEXT_PUBLIC_` are inlined into the browser bundle at **build** time, so they are public by design and a change to them requires a rebuild. Everything else is server-only and read at run time.

Locally, the app reads `.env.local` in the project root. In production you set the same names in the host's dashboard. `.gitignore` already excludes `.env*`, so the file cannot be committed by accident. Note that no `.env.example` file exists in the repository although the README refers to one; the full list of names is in section 2.1 below.

### 1.2 Database and row-level security

With Supabase the browser talks to the database directly using the **anon key**, which ships inside the JavaScript bundle. That key is not a secret. What protects the data is **row-level security (RLS)**: Postgres policies that say which rows the anon role may read or write. The general rule for a study platform is:

- The browser needs to **insert** messages and read messages in its own room; it needs to **insert** survey rows. It never needs to read other participants' intake data.
- Anything a researcher reads in bulk (intake, surveys, transcripts) is read through the Supabase dashboard, SQL, or a server route that uses the **service-role key**, which is server-only and never prefixed `NEXT_PUBLIC_`.
- A policy of `USING (true)` for the anon role makes a table world-readable to anyone holding the bundle. That is the state HABIT's shipped SQL leaves the intake and survey tables in; see section 2.3 and the Known limitations document before any live use.

### 1.3 Realtime

Chat pages subscribe to inserts on the `messages` table filtered by room, so two browsers in the same room see each other's messages without polling. In Supabase, realtime must be **enabled per table** (Database, Replication, or the table's realtime toggle in the dashboard) or the subscriptions silently receive nothing and the pages appear to hang.

### 1.4 The LLM provider

The app needs one key and, optionally, a base URL. All model names are hardcoded in the routes except the main chat model on `finance`, which reads an environment variable. Budget and rate limits are set on the provider side; the app has no rate limiting of its own.

### 1.5 Email

The verification email is sent from a fixed address on a domain you must verify with the provider. If the key is missing or the domain is not verified, the app reports the reason and, after the participant presses resend, shows the verification code in the browser instead, which means email ownership is not actually checked in that mode.

### 1.6 Hosting

The app is a standard Next.js 14 project: build with `npm install && npm run build` (the branch ships a `package-lock.json`, so `npm ci` gives a repeatable install), run with `npm run start`, and honour the host's `PORT`. The main chat route declares a 60-second function timeout for serverless hosts. One route calls the app's own API over HTTP, so the app must know its public origin (section 2.1, `APP_URL`).

---

## Part 2: HABIT specifics

### 2.1 Environment variables (names only)

| Name | Read in | Purpose | Required |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `lib/supabaseClient.ts` | Supabase project URL | Yes |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `lib/supabaseClient.ts` | Supabase anon (public) key | Yes |
| `OPENAI_API_KEY` | `lib/openai.ts`, chat routes | LLM calls | Yes, or chat returns 500 |
| `OPENAI_API_BASE` | `lib/openai.ts` | OpenAI-compatible base URL; default `https://api.openai.com/v1` | No |
| `OPENAI_MODEL` | `app/api/chat/route.ts` (`finance` only) | Main chat model; default `gpt-4o-mini` | No |
| `APP_URL` or `NEXT_PUBLIC_APP_URL` | `lib/appUrl.ts` | Public origin of the app, used by `/api/chat` to call `/api/evaluate-position` on itself; default `http://localhost:3000` | Yes in production |
| `RESEND_API_KEY` | `lib/email-service.ts`, `app/api/email-status/route.ts` | Verification email | No; falls back to on-screen code |
| `NEXT_PUBLIC_DEMO_MODE` | `middleware.ts`, `lib/demo-mode.ts` (`preview` only) | `"true"` locks the site to the Enron flow; needs a rebuild to change | No |
| `NODE_ENV`, `VERCEL` | `app/api/email-status/route.ts`, demo gates | Platform-set; reported, and `development` enables the skip-gates control on `preview` | Platform-set |

Values that are hardcoded and act as configuration (change them in code): the email sender address in `lib/email-service.ts`; the model names and temperatures in each route; the 15-minute session length and the confederate name "Ben" in the human-confederate pages; the Enron retrieval service host in `app/api/chat/route.ts`.

A minimal `.env.local` lists the names above with your own values. Do not paste a filled-in copy into a note, a chat or an issue.

### 2.2 Accounts to create

1. **Supabase**: one project. From its API settings take the project URL and the anon key. Apply the schema (2.3) in the SQL editor. Enable realtime on `messages`.
2. **OpenAI** (or a compatible provider): one key with a spending limit. The routes use `gpt-4o`, `gpt-4o-mini` and `gpt-3.5-turbo` by name; check the provider still serves them or change the names.
3. **Resend**: one key, and verify the domain the sender address uses. The code's sender is on `habitsimulation.xyz`; change it in `lib/email-service.ts` for your own domain.
4. **Host**: Vercel (the original) or any Node host. The original Vercel project lives in the contract engineer's personal account, so a fresh deployment is a new project, not a transfer.

### 2.3 Database schema (the worked example)

The repository ships SQL for three tables and none for the other three. Apply the shipped files, then create the missing tables from the column lists below, which are reconstructed from the code. Treat the policies in the shipped files as placeholders to replace, not as a design.

**Shipped SQL (repo root):**

| File | Effect |
|---|---|
| `supabase_user_data_schema.sql` | Creates `user_data` (intake: email, user_id, name, age, sex, education, occupation, five 1–7 opinion columns, consent flag and timestamp, created/updated) with indexes and an `updated_at` trigger. RLS policy allows all operations for everyone. |
| `supabase_user_data_fix.sql` | `CREATE TABLE IF NOT EXISTS` variant of the same table without `consent_timestamp`. Use one or the other, not both. |
| `supabase_user_data_add_email.sql` | Adds an `email` column; redundant if the schema file was applied. |
| `supabase_survey_schema.sql` | Creates `survey_responses` (post-chat survey: room_id, user_id, room_type, session_duration, five rating columns stored as text, suspected_ai, ai_suspicion_reason, improvements, would_participate_again, additional_comments). Open insert and select policies. |
| `supabase_survey_schema_fix.sql` | Renames those policies; same effect. |
| `supabase_disable_rls.sql` | Disables RLS on `survey_responses` entirely. Do not apply this in a live deployment. |
| `supabase_exit_survey_schema.sql` | Creates `exit_surveys` (Scotobot and Enron tracks: user_id, room_id, session_type, satisfaction_rating 1–5, feedback, session_duration). Open policies for anon and authenticated. |
| `supabase_exit_survey_update.sql` | Adds `email`, `send_csi_info`, `send_csi_class` opt-in columns to `exit_surveys`. |

Two known mismatches between the shipped SQL and the code: `user_data.age` is `NOT NULL` but the API writes null when a participant chooses "not specified", and the five opinion columns are `CHECK (>= 1)` but the API writes 0 for a missing answer. Either relax the constraints or fix the route; otherwise those inserts fail with a 500.

**Tables with no shipped SQL** (create by hand; column names from the code, see the Developer guide for call sites):

- `rooms`: `id` (uuid, default generated), `type` (text: `1v1`, `1v1-human`, `2v1`, `2vs4`, `team-vs-team`, `llm-vs-confederate`, `enron`, `scotobot`), `status` (text: `waiting`, `filling`, `active`, `ended`), `confederate_id` (text, persona name or `enron_ai`), `topic` (text, topic key), `team_assignments` (json), `justice_robert_id`, `llm_user_1`, `llm_user_2`, `llm_user_3` (text), `created_at`, `updated_at`.
- `room_users`: `id`, `room_id` (references rooms), `user_id` (text), `user_name` (text), `position_data` (json; stance and intensity written by `/api/evaluate-position`), `debate_topic` (text), `created_at`.
- `messages`: `id`, `room_id` (references rooms), `sender_id` (text: a user id, `confederate`, `llm_user_1..3`, an `llm_*` id, `enron_ai`, `justice_robert`, `system` or `moderator`), `sender_role` (text: `user`, `assistant`, `system`; moderator lines are written as `system`), `content` (text), `created_at`.

Enable realtime on `messages`. The Developer guide's data-model section carries the per-column citations once the code check is complete.

**Policies to write instead of the shipped ones.** For a live study: anon may insert into `messages`, `room_users`, `user_data`, `survey_responses` and `exit_surveys`; anon may select from `rooms`, `room_users` and `messages` (the pages need them to render rooms); anon has no select on `user_data`, `survey_responses` or `exit_surveys`; no update or delete for anon anywhere except the room status updates the join and exit routes perform, which should move to a server route using the service-role key. Researchers read everything through the dashboard or SQL.

### 2.4 Running locally

```bash
git clone https://github.com/Sawyer-Laboratory/SawyerLab-HABIT.git
cd SawyerLab-HABIT
git checkout finance
npm install
```

Create `.env.local` with the names in 2.1, then:

```bash
npm run dev
```

Open http://localhost:3000. On the `preview` branch in development, a control in the bottom-right corner skips email verification and consent; it is disabled outside development.

The build is configured to ignore TypeScript and ESLint errors (`next.config.mjs`), so a successful build is not evidence the code type-checks. Several dependencies are pinned to `latest`, so a fresh install may pull breaking versions of the AI SDK; `npm ci` installs the versions in the committed `package-lock.json`, but `npm install` may move them; if `generateText` options fail after an `npm install`, pin `ai` and `@ai-sdk/openai` to versions current in April 2026.

### 2.5 Deploying

1. Create the host project from the repository and select the branch (`finance` for the research platform, `preview` for the Enron-only demo).
2. Set every name from 2.1, with `APP_URL` as the public HTTPS origin and, for the demo, `NEXT_PUBLIC_DEMO_MODE=true`.
3. Build command `npm install && npm run build`, start command `npm run start`.
4. Verify after deploy: `GET /api/email-status` reports whether the email key is present; open `/chat/llm-vs-confederate` to exercise a model call without a participant; send one message in a `1v1` room and confirm a row appears in `messages`.
5. `maintenance.html` in the repo root is a static page to serve while the site is down; it is not wired to anything automatically.

### 2.6 Getting data out

There is no export inside the app. Data is read from Supabase: the dashboard's table view with CSV download, or SQL. A session is reconstructed by joining `rooms` to `room_users` and `messages` on `room_id`, ordered by `messages.created_at`; intake joins on `user_data.user_id = room_users.user_id`; post-chat surveys join on `survey_responses.room_id`. The in-chat opinion poll on the prototype is not stored anywhere; on the branches, stance tracking for the AI side lands in `room_users.position_data`, and participant opinions are the five intake columns only.
