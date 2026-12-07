## HABIT Platform – System Map

This document describes the high‑level architecture of the HABIT platform, with a focus on the hooks between the **core engines** and the various **plugin‑style components** (room types, personas, moderation, RAG, etc.).

For frameworks, request flow, and Digital Ocean hosting, see [`architecture.md`](./architecture.md).

---

## 1. High‑Level Architecture

The platform is a Next.js 14 App Router application with:

- **Frontend UIs** under `app/` and `components/`
- **API routes / engines** under `app/api/`
- **Shared utilities and “sub‑engines”** under `lib/`
- **Supabase** as the primary backend datastore (`rooms`, `room_users`, `messages`, `user_data`, survey tables)

At a high level:

- Users land on room / signup / survey flows.
- Room join APIs create or reuse `rooms` and `room_users` entries.
- Chat pages subscribe to `messages` via Supabase realtime.
- When a user sends a message, the UI:
  - Inserts the message into `messages`
  - Optionally calls `/api/moderate`
  - Calls the appropriate chat engine (`/api/chat` or `/api/chat/team-vs-team`)
- Chat engines call external LLMs (and optional RAG), update Supabase, and sometimes call the stance evaluator.

### 1.1 Mermaid System Diagram

```mermaid
flowchart LR
  subgraph Browser[Browser UIs]
    RoomsUI["Rooms / signup / surveys"]
    Chat1v1["Chat pages (1v1, 2v1, 2vs4, Enron, Scotobot, LLM-vs-confederate)"]
    ChatTeam["Chat page (team-vs-team)"]
  end

  subgraph Server[Next.js backend]
    subgraph RoomsEngine[Room / Matching Engine]
      JoinRoutes["/api/rooms/*/join"]
      RoomAPIs["/api/rooms/[roomId]/*"]
    end

    subgraph ChatEngines[Chat Engines]
      CoreChat["/api/chat"]
      TeamChat["/api/chat/team-vs-team"]
    end

    Mod["/api/moderate"]
    EvalPos["/api/evaluate-position"]
    Opin["lib/opinion-analyzer.ts"]
  end

  subgraph Infra[External Infra]
    DB[(Supabase<br/>rooms, room_users, messages, user_data)]
    OpenAI["OpenAI APIs"]
    EnronRAG["Enron RAG API"]
    Email["Resend (email)"]
  end

  RoomsUI --> JoinRoutes --> DB
  RoomsUI --> RoomAPIs --> DB

  Chat1v1 --> Mod
  ChatTeam --> Mod

  Chat1v1 --> CoreChat
  ChatTeam --> TeamChat

  CoreChat --> DB
  TeamChat --> DB

  CoreChat --> OpenAI
  CoreChat --> EnronRAG
  TeamChat --> OpenAI

  CoreChat --> EvalPos --> DB
  JoinRoutes --> Opin

  RoomsUI --> DB
  Chat1v1 --> DB
  ChatTeam --> DB

  RoomsUI --> Email
```

---

## 2. Core Engines

### 2.1 Chat Engines

| Engine                         | Location                        | Responsibilities                                                                                     | Depends On                                      |
|--------------------------------|---------------------------------|------------------------------------------------------------------------------------------------------|-------------------------------------------------|
| **Core chat engine**           | `app/api/chat/route.ts`        | Main LLM engine for 1v1, 2v1, 2vs4, Enron, Scotobot, LLM‑vs‑confederate modes. Builds prompts, calls LLMs, optionally calls Enron RAG, triggers stance evaluation, and writes messages to Supabase. | OpenAI, Supabase, Enron RAG, `/api/evaluate-position` |
| **Team vs team chat engine**   | `app/api/chat/team-vs-team/route.ts` | Multi‑agent engine for team‑vs‑team debates. Selects which LLMs respond, generates persona‑specific messages, and persists to Supabase. | OpenAI, Supabase                               |

### 2.2 Room / Matching Engine

| Component                    | Location / Pattern                      | Responsibilities                                                                                           |
|-----------------------------|-----------------------------------------|----------------------------------------------------------------------------------------------------------|
| **Room fetch APIs**        | `app/api/rooms/[roomId]/**`             | Fetch room metadata, list members, handle exit events (e.g., write system “PARTICIPANT_EXITED” messages). |
| **Join / matching routes** | `app/api/rooms/<type>/join/route.ts`    | Create or reuse rooms for each experimental condition (1v1, 1v1-human, 2v1, 2vs4, team-vs-team, Enron, Scotobot, LLM-vs-confederate) and insert participants into `room_users`. |

### 2.3 Moderation & Stance Engines

| Engine                           | Location                         | Responsibilities                                                                                          |
|----------------------------------|----------------------------------|-----------------------------------------------------------------------------------------------------------|
| **Moderation engine**           | `app/api/moderate/route.ts`      | Multi‑layer moderation for user messages (LLM‑based, contextual). Returns safe/unsafe classification for UIs. |
| **Position evaluation engine**  | `app/api/evaluate-position/route.ts` | Evaluates and updates an LLM participant’s stance and intensity (`position_data`) based on the latest message, writing back to `room_users`. |

### 2.4 Opinion Engines

| Engine                         | Location                 | Responsibilities                                                                                      |
|--------------------------------|--------------------------|-------------------------------------------------------------------------------------------------------|
| **Opinion analyzer**          | `lib/opinion-analyzer.ts` | Analyzes Likert‑scale user opinions, finds extreme topics, and maps opinions to chat topics for room configuration. |
| **Opinion tracker**           | `lib/opinion-tracker.ts` | Tracks opinion changes over time (client‑side structures for recording shifts in stance).            |

---

## 3. Plugin Surfaces and Hooks

### 3.1 Room Types as Plugins

Room “types” behave like plugins over a shared Supabase schema.

| Room Type             | Join Route                                     | Typical Chat Page(s)                      | Engine(s) Used                      | Notes                                                                                              |
|-----------------------|-----------------------------------------------|-------------------------------------------|-------------------------------------|---------------------------------------------------------------------------------------------------|
| `1v1`                 | `app/api/rooms/1v1/join/route.ts`            | `app/chat/1v1/page.tsx`                   | `/api/chat`                         | Human vs AI confederate. Topic chosen via opinion analyzer.                                       |
| `1v1-human`           | `app/api/rooms/1v1-human/join/route.ts`      | `app/chat/1v1-human/page.tsx`, `.../confederate/page.tsx` | `/api/chat` (for AI confed training if used) | Human vs human; confederate bypasses auth via dedicated link.                                     |
| `2v1`                 | `app/api/rooms/2v1/join/route.ts`            | `app/chat/2v1/page.tsx`                   | `/api/chat`                         | Multi‑participant (likely human + multiple AI confederates).                                      |
| `2vs4`                | `app/api/rooms/2vs4/join/route.ts`           | `app/chat/2vs4/page.tsx`                  | `/api/chat`                         | Larger group debate with multiple AI participants.                                               |
| `team-vs-team`        | `app/api/rooms/team-vs-team/join/route.ts`   | `app/chat/team-vs-team/page.tsx`          | `/api/chat/team-vs-team`           | Red vs Blue teams with human and LLM members; server assigns team composition.                   |
| `enron`               | `app/api/rooms/enron/join/route.ts`          | `app/chat/enron/page.tsx`                 | `/api/chat`                         | Enron whaling project – Enron RAG used conditionally.                                            |
| `scotobot`            | `app/api/rooms/scotobot/join/route.ts`       | `app/chat/scotobot/page.tsx`              | `/api/chat`                         | Chief Justice Roberts persona for constitutional law scenarios.                                  |
| `llm-vs-confederate`  | `app/api/rooms/llm-vs-confederate/join/route.ts` | `app/chat/llm-vs-confederate/page.tsx` | `/api/chat`                         | LLM vs human confederate training mode.                                                          |

**Hook pattern**:

- Join routes **create / reuse** `rooms` rows with:
  - `type` = room type string
  - `status` (`waiting`, `filling`, `active`)
  - Mode‑specific metadata (`confederate_id`, `topic`, `team_assignments`, `justice_robert_id`, etc.)
- They insert participants into `room_users` with:
  - `user_id`, `user_name`, optional `position_data`, `debate_topic`.
- Chat pages:
  - Subscribe to `messages` filtered by `room_id`
  - Call `/api/moderate` before hitting chat engines where enabled
  - Call `/api/chat` or `/api/chat/team-vs-team` with metadata such as `roomType`, `sessionType`, `confederateName`, `roomId`, `responderId`.

### 3.2 Persona / Confederate Registry

Personas encapsulate **behavioral style** and **role instructions** for AI participants, and are referenced by name.

| Registry                      | Location                        | Key Entries (examples)                                  | Used By                                  |
|-------------------------------|---------------------------------|---------------------------------------------------------|------------------------------------------|
| **Confederate descriptions** | `app/api/chat/route.ts`        | `Ben`, `Chuck`, `Jamie`, `Taylor`, `Alex`, `Enron AI Assistant`, `Justice ROBert`, etc. | Core chat engine `/api/chat`             |
| **Participant personas**     | `app/api/chat/team-vs-team/route.ts` | Same core confederates plus extra names like `Riley`, `Sam`, `Jordan`, `Casey`, `Morgan`, `Avery`. | Team vs team engine `/api/chat/team-vs-team` |

**Hook pattern**:

- Join routes and room creation logic set:
  - `rooms.confederate_id` and mode‑specific fields (`llm_user_1`, `llm_user_2`, etc.).
  - Corresponding `room_users.user_name` for LLM entries.
- Chat engines receive `confederateName` or infer the persona from the LLM `user_id` / `user_name`.
- Engines look up the persona description from the registry and insert it into the `system` prompt under a “character profile” section.
- Special‑case personas (e.g., Enron assistant, Justice Roberts) trigger additional prompt logic.

### 3.3 Enron RAG Plugin

The Enron whaling mode integrates an external RAG service.

| Component                | Location                 | Responsibilities                                                                                       |
|--------------------------|--------------------------|--------------------------------------------------------------------------------------------------------|
| **RAG router**          | `app/api/chat/route.ts`  | `shouldUseRAGRouter` uses OpenAI to classify user queries (personal_info / email_query / phishing_email / general) and decides whether to call RAG. |
| **RAG caller**          | `app/api/chat/route.ts`  | `callEnronRAG` sends the user question to a Heroku‑hosted Enron RAG API and returns sources and snippets. |
| **Enron chat UI**       | `app/chat/enron/page.tsx` | Enforces Enron mode flags (`isEnronAssistant`, `confederateName`, `sessionType`), displays RAG sources for each AI message. |

**Hook conditions**:

- Request to `/api/chat` sets:
  - `isEnronAssistant: true`
  - `confederateName: "Enron AI Assistant"`
  - `sessionType: "enron_whaling"`
- Engine:
  - Calls `shouldUseRAGRouter(lastUserMessage)`
  - If `shouldUseRAG` is true, calls `callEnronRAG` and injects its output into the system prompt as **CONTEXT FROM ENRON EMAIL ARCHIVE**.
  - Returns `ragResponse` in the HTTP response for the UI to render.

### 3.4 Moderation Plugin

| Component            | Location                    | Responsibilities                                                                           |
|----------------------|-----------------------------|--------------------------------------------------------------------------------------------|
| **Moderation engine** | `app/api/moderate/route.ts` | Uses an LLM‑based classifier (and optionally other checks) to mark messages safe/unsafe.   |
| **1v1 chat UI**     | `app/chat/1v1/page.tsx`     | Calls `/api/moderate` after user inserts a message and shows moderator system messages if unsafe. |
| **Team vs team UI** | `app/chat/team-vs-team/page.tsx` | Same pattern; uses `isUnsafeResponse` to style moderator messages distinctly.            |

**Hook pattern**:

- UI inserts a user message into `messages` in Supabase.
- UI calls `/api/moderate` with `{ message, context, topic }`.
- If unsafe:
  - Inserts a **moderator system message** into `messages` and **does not** call chat engines.
- If safe or moderation fails:
  - Calls `/api/chat` or `/api/chat/team-vs-team`.

### 3.5 Opinion Analyzer / Topic Selector

| Component                 | Location                     | Responsibilities                                                                            |
|---------------------------|------------------------------|---------------------------------------------------------------------------------------------|
| **Opinion analyzer**     | `lib/opinion-analyzer.ts`    | Converts survey responses into extremeness metrics, picks most extreme topics, and maps them to chat topic keys. |
| **1v1 room join**        | `app/api/rooms/1v1/join/route.ts` | Dynamically imports opinion analyzer, chooses a debate topic, and writes to `rooms.topic`. |
| **Chat UIs (topics)**    | various `app/chat/**/page.tsx` | Use `chatTopicDisplayNames` to show human‑readable topic names based on `rooms.topic`.     |

**Hook pattern**:

- Demographics/survey flows store opinions (often in Supabase and/or `sessionStorage`).
- When creating a `1v1` room (and potentially other modes), the join route:
  - Reads opinions from the request.
  - Uses `getTopicToDebate` and `opinionToChatTopicMap` to select a topic key.
  - Writes the topic to `rooms.topic`.
- Chat UIs then:
  - Read `room.topic` and map to a user‑facing label via `chatTopicDisplayNames`.

### 3.6 Position Evaluation Plugin

| Component                   | Location                         | Responsibilities                                                                            |
|-----------------------------|----------------------------------|---------------------------------------------------------------------------------------------|
| **Position evaluation API** | `app/api/evaluate-position/route.ts` | Evaluates LLM messages for stance/intensity change and updates `room_users.position_data`. |
| **Core chat engine hook**  | `app/api/chat/route.ts`          | After generating an LLM confederate response, calls `/api/evaluate-position` with message and context. |

**Hook pattern**:

- `/api/chat` detects when the session has:
  - `confederateName` (i.e., an LLM confederate is present),
  - `debateTopic`,
  - `roomId` and `responderId` (LLM user id).
- After generating `generatedText`:
  - It calls `/api/evaluate-position` with:
    - `message`, `currentPosition`, `debateTopic`, `roomId`, `llmUserId`.
  - The evaluator:
    - Uses OpenAI to infer `confidenceChange` and `messageType`.
    - Updates `position_data` (stance, intensity, color) in `room_users`.
- UIs can display evolving stance indicators based on `position_data`.

---

## 4. External Dependencies and Local Development

This section summarizes the major external dependencies that must be available for a working local environment.

### 4.1 Node / Framework / UI

- **Next.js 14.2.16**, React 18, TypeScript 5
- Tailwind CSS 3, Radix UI primitives, Framer Motion

Local steps (from repo root):

```bash
npm install
npm run dev
```

### 4.2 Services and Environment Variables

| Service       | Purpose                                      | Env Vars (examples)                      | Notes                                                         |
|---------------|----------------------------------------------|------------------------------------------|--------------------------------------------------------------|
| **Supabase**  | Primary database (rooms, messages, users)   | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Use provided SQL files to create schema in your Supabase project. |
| **OpenAI**    | Core LLMs, moderation, RAG router, stance   | `OPENAI_API_KEY`, optional `OPENAI_API_BASE` (default `https://api.openai.com/v1`) | Used across `/api/chat`, `/api/moderate`, `/api/evaluate-position`, and RAG router. |
| **Resend**    | Email verification and status                | `RESEND_API_KEY`                         | Used by email‑related API routes.                            |
| **Enron RAG** | Email‑archive retrieval augmentation         | (none, uses a fixed URL)                 | Hosted external HTTP endpoint called from `/api/chat`.       |

For full setup:

1. Create `.env.local` based on `.env.example` (if present) or the README.
2. Point Supabase variables at a dev project and apply the SQL schemas.
3. Set `OPENAI_API_KEY` and `RESEND_API_KEY` to valid keys. Set `APP_URL` or `NEXT_PUBLIC_APP_URL` to the deployed origin so `/api/chat` can call `/api/evaluate-position`. Optional: `OPENAI_API_BASE` for a non-default OpenAI-compatible endpoint.

---

## 5. How to Add New “Plugins”

### 5.1 New Room Type

1. **Decide on a type string**, e.g. `my-new-mode`.
2. **Create a join route** at `app/api/rooms/my-new-mode/join/route.ts`:
   - Create or reuse a `rooms` row with `type: "my-new-mode"`.
   - Insert the current user and any LLM participants into `room_users`.
3. **Create a chat page** at `app/chat/my-new-mode/page.tsx`:
   - Call the join route on load.
   - Subscribe to `messages` in Supabase for the returned `roomId`.
   - On user message, follow the moderation → engine call pattern.
4. **Wire into the core engine(s)**:
   - For 1v1‑style modes, call `/api/chat` and pass any needed flags (`roomType`, `sessionType`, `confederateName`, etc.).
   - For multi‑agent/team modes, call `/api/chat/team-vs-team` with `teamAssignments`.

### 5.2 New Persona

1. Add a description to the relevant registry:
   - `confederateDescriptions` in `app/api/chat/route.ts` (for 1v1 / Enron / Scotobot‑like modes), or
   - `participantPersonas` in `app/api/chat/team-vs-team/route.ts` (for team vs team).
2. Ensure join logic or room initialization uses that name in:
   - `rooms.confederate_id` or `rooms.llm_user_*`, and
   - `room_users.user_name` for LLM participants.
3. Make chat pages pass or infer that `confederateName` / LLM id when calling the engine.

### 5.3 New Auxiliary Engine

For things like new moderation layers, topic selection schemes, or stance visualizations:

1. Implement a dedicated API route or lib module under `app/api/` or `lib/`.
2. Identify the core engine(s) or UIs that should call it.
3. Add a targeted hook:
   - From UIs (e.g., call a new `/api/moderate-2` before `/api/chat`), **or**
   - From existing engines (e.g., call a new opinion or logging service after LLM generation).

This document should serve as the primary reference for how the core engines interact with plugin‑style components and which dependencies must be in place for local development.

