# HABIT Platform — Architecture

Technical architecture for the HABIT (Human Agent Behavioral Interaction Toolkit) codebase: frameworks, request flow, data model, and how experiment modes plug into shared infrastructure.

For room-type plugin hooks and API wiring tables, see also [`system.md`](./system.md). For a stakeholder-oriented diagram, see [`system-overview.md`](./system-overview.md).

---

## 1. Summary

HABIT is a **Next.js 14** application using the **App Router**. The browser runs React client components for signup, surveys, and chat. Server logic lives in **API route handlers** (`app/api/**`) and **Server Actions** (`lib/actions.ts`). **Supabase** (Postgres + Realtime) stores rooms, participants, messages, and survey data. **OpenAI** powers debate agents, moderation, and stance evaluation, primarily through the **Vercel AI SDK** (`ai`, `@ai-sdk/openai`).

Production deployments target **Digital Ocean** (e.g. App Platform or a Node process behind a load balancer) running `next build` and `next start`, with environment variables configured in the DO control panel or container spec.

---

## 2. Tech stack and how it is applied

### Next.js 14 (App Router)

| Concern | Implementation |
|--------|----------------|
| Pages & layouts | `app/**` — e.g. `app/signup/*`, `app/chat/*`, `app/rooms/page.tsx` |
| HTTP APIs | `app/api/**/route.ts` — chat, rooms, moderate, surveys |
| Server Actions | `lib/actions.ts` — `createUser`, `verifyCode` (`"use server"`) |
| Global shell | `app/layout.tsx` — root layout, dev demo controls |

Chat pages are **client components** that `fetch` API routes and use the Supabase JS client directly. There is no separate backend service.

### React 18

- Per-mode chat pages own message list state, members, timers, and survey UI via hooks.
- Shared UI in `components/` (`PageTransition`, `PostSurvey`, `VerificationCodeInput`, etc.).

### TypeScript

Types for components and `lib/` utilities; some shapes are inferred from Supabase usage.

### Tailwind CSS + Radix UI (shadcn-style)

- `components/ui/*` — Radix primitives (dialog, tabs, checkbox, …) with Tailwind styling.
- `cn()` in `lib/utils.ts` — `clsx` + `tailwind-merge`.
- `framer-motion` — transitions and message animations.
- `lucide-react` — icons.

### Supabase (`@supabase/supabase-js`)

- Client: `lib/supabaseClient.ts` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
- **Tables**: `rooms`, `room_users`, `messages`, `user_data` (and survey-related tables per SQL files in repo root).
- **Realtime**: chat UIs subscribe to `messages` for `room_id`; sends also update local state optimistically.
- **Matching**: `app/api/rooms/<type>/join/route.ts` creates or joins rooms and inserts `room_users`.

### Vercel AI SDK (`ai`, `@ai-sdk/openai`)

- Provider config: `lib/openai.ts` (`OPENAI_API_KEY`, optional `OPENAI_API_BASE`).
- `generateText` in:
  - `app/api/chat/route.ts`
  - `app/api/chat/team-vs-team/route.ts`
  - `app/api/chat/llm-vs-confederate/route.ts`
  - `app/api/evaluate-position/route.ts`
- Persona names (Ben, Chuck, Jamie, …) map to system-prompt blocks inside those routes; `roomType` / `confederateName` select behavior.

### OpenAI (direct HTTP for moderation)

- `app/api/moderate/route.ts` calls `getOpenAIChatCompletionsUrl()` with `gpt-3.5-turbo` and a fixed classifier prompt (not `generateText`).
- **Fail-open**: API errors → treat message as safe so sessions are not blocked.

### Resend

- `lib/email-service.ts` — verification emails from `lib/actions.ts` during signup.
- `RESEND_API_KEY` required for production email; UI can show fallback code if send fails.

### Zod

- Request validation on selected API routes (surveys, some chat payloads).

### Development-only

- `lib/demo-skip-gates.ts` + `components/demo-flow-controls.tsx` — in development only, skip verify/consent via `localStorage`. Disabled when `NODE_ENV !== "development"`.

---

## 3. Request flow

```text
Participant UI (app/chat/*, app/signup/*)
    │
    ├─► Supabase (rooms, room_users, messages; realtime)
    │
    ├─► POST /api/moderate          (selected modes, after user message)
    │
    ├─► POST /api/chat | /api/chat/team-vs-team | /api/chat/llm-vs-confederate
    │
    ├─► POST /api/rooms/<type>/join
    ├─► GET  /api/rooms/[roomId]/members
    │
    └─► POST /api/evaluate-position
```

```mermaid
flowchart TB
  subgraph Client["Browser"]
    Signup["Signup / surveys / consent"]
    ChatUI["Chat pages per room type"]
  end

  subgraph Next["Next.js server"]
    Actions["Server Actions"]
    Join["/api/rooms/*/join"]
    Mod["/api/moderate"]
    Chat["/api/chat*"]
    Eval["/api/evaluate-position"]
  end

  subgraph External["External"]
    SB[(Supabase)]
    OAI[OpenAI-compatible API]
    Resend[Resend]
    EnronRAG[Enron RAG API]
  end

  Signup --> Actions
  Signup --> Resend
  ChatUI --> SB
  ChatUI --> Join --> SB
  ChatUI --> Mod --> OAI
  ChatUI --> Chat --> OAI
  ChatUI --> Chat --> SB
  Chat --> Eval --> SB
  Chat --> EnronRAG
```

---

## 4. Data model (Supabase)

| Table / concept | Role |
|-----------------|------|
| `rooms` | Session: `type`, `status`, `topic`, mode fields (`confederate_id`, teams, …) |
| `room_users` | Participants; optional `position_data`, `debate_topic` |
| `messages` | `room_id`, `sender_id`, `sender_role`, `content` |
| `user_data` | Demographics / survey payloads |

Apply schema from repo SQL files (`supabase_user_data_schema.sql`, `supabase_exit_survey_schema.sql`, etc.) in your Supabase project.

---

## 5. Room types (plugins)

| `rooms.type` | Join route | Chat UI | Chat engine |
|--------------|------------|---------|-------------|
| `1v1` | `app/api/rooms/1v1/join` | `app/chat/1v1` | `/api/chat` |
| `1v1-human` | `app/api/rooms/1v1-human/join` | `app/chat/1v1-human`, `.../confederate` | Human–human; participant uses `/api/moderate` |
| `2v1` | `app/api/rooms/2v1/join` | `app/chat/2v1` | `/api/chat` |
| `2vs4` | `app/api/rooms/2vs4/join` | `app/chat/2vs4` | `/api/chat` |
| `team-vs-team` | `app/api/rooms/team-vs-team/join` | `app/chat/team-vs-team` | `/api/chat/team-vs-team` |
| `llm-vs-confederate` | `app/api/rooms/llm-vs-confederate/join` | `app/chat/llm-vs-confederate` | `/api/chat/llm-vs-confederate` |
| `enron` | `app/api/rooms/enron/join` | `app/chat/enron` | `/api/chat` + Enron RAG |
| `scotobot` | `app/api/rooms/scotobot/join` | `app/chat/scotobot` | `/api/chat` |

Topic assignment for some modes: `lib/opinion-analyzer.ts` (survey → extreme topic → `rooms.topic`).

---

## 6. Moderation

| Piece | Location |
|-------|----------|
| Classifier API | `app/api/moderate/route.ts` |
| UI integration | After message insert in: `1v1`, `2v1`, `2vs4`, `team-vs-team`, `1v1-human` (participant), `llm-vs-confederate` |

**Policy** (LLM prompt): personal insults, inappropriate off-topic requests, AI-detection questions. Strong topic disagreement is allowed.

**On unsafe**: insert moderator system message (`isUnsafeResponse` → red UI); skip AI reply where applicable.

**Not wired**: `1v1-human/confederate`, Scotobot, Enron (current code).

**Welcome moderator**: initial session rules message when room activates — separate from safety classification.

---

## 7. Signup and parallel study tracks

**Main (DEFCON-style) flow:**

1. `app/signup` → `createUser` (Server Action)
2. `app/signup/verify`
3. `app/signup/informed-consent`
4. `app/signup/pre-survey_defcon` → demographics → `app/rooms`

**Other tracks:** `app/scotobot/**`, `app/enron/**` (separate consent and entry).

---

## 8. API routes (reference)

| Route | Purpose |
|-------|---------|
| `POST /api/chat` | Core LLM (1v1, 2v1, 2vs4, Enron, Scotobot, …) |
| `POST /api/chat/team-vs-team` | Team debates |
| `POST /api/chat/llm-vs-confederate` | LLM vs confederate training |
| `POST /api/moderate` | Safety classification |
| `POST /api/evaluate-position` | Stance / intensity on `room_users` |
| `POST /api/rooms/<type>/join` | Room create / match |
| `GET /api/rooms/[roomId]/members` | Participants |
| `POST /api/rooms/[roomId]/exit` | Exit / system messages |
| `POST /api/survey`, `POST /api/exit-survey` | Surveys |
| `POST /api/resend-code` | Resend verification |
| `GET /api/user-data` | Participant data |

---

## 9. Hosting on Digital Ocean

Typical production setup:

1. **Build**: `npm ci && npm run build`
2. **Run**: `npm run start` (default port `3000`; set `PORT` if the platform requires it)
3. **Environment**: configure all variables from the root README (Supabase, OpenAI, `APP_URL` = public HTTPS origin, Resend)
4. **HTTPS**: terminate TLS at DO load balancer / App Platform ingress; set `APP_URL` to that public URL so server-side `fetch` to `/api/evaluate-position` resolves correctly

`isDemoSkipGatesActive()` is **off** in production (`NODE_ENV=production`).

---

## 10. Repository layout (technical)

```text
app/
  api/          Route handlers
  chat/         Per-mode debate UIs
  signup/       Onboarding
  scotobot/     ScotoBOT study
  enron/        Enron study
components/     Shared UI + demo-flow-controls
lib/            actions, supabase, openai, opinion-analyzer, …
docs/           architecture.md, system.md, system-overview.md
supabase_*.sql  Schema helpers
```
