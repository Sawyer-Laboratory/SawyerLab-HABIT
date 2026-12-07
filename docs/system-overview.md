## HABIT Platform – Executive System Overview

This diagram is meant to be **glanceable for non‑technical stakeholders** while still mapping cleanly to the real code structure so engineers can see that the architecture is sound.

---

## 1. Executive System Map

```mermaid
flowchart LR
  subgraph UI["Web Frontend UI (Next.js)"]
    Chat["Debate & Chat Interfaces"]
    Onboard["Onboarding & Surveys"]
    Lobby["Room Lobby & Researcher Views"]
    ConfPortals["Confederate Portals"]
  end

  subgraph Backend["HABIT Application Backend (Next.js API routes)"]
    RoomMgr["Room & Matchmaking Engine\n(/api/rooms/*)"]
    ChatEngine["Chat Orchestration Engine\n(/api/chat, /api/chat/team-vs-team)"]
    Safety["Moderation & Safety Layer\n(/api/moderate)"]
    Data["Experiment & Data Capture Service\n(/api/survey, /api/exit-survey, /api/evaluate-position)"]
  end

  subgraph LLM["LLM Hosting & Knowledge"]
    OpenAI["OpenAI (LLM provider)"]
    EnronRAG["Enron RAG Email Archive"]
  end

  subgraph Infra["Data, Auth & Messaging"]
    Supabase["Supabase (DB, Realtime, Auth)"]
    Email["Resend (Transactional Email)"]
  end

  UI <--> Backend:::wire
  Backend --> LLM:::wire
  Backend --> Supabase:::wire
  Backend --> Email:::wire
  Backend --> EnronRAG:::wire
  UI --> Supabase:::wire

  classDef wire stroke-width:2px;
```

In words:

- **Web Frontend UI** – all user‑facing pages: debates, onboarding, surveys, researcher and confederate entry points.
- **Application Backend** – the HABIT “brain” that:
  - manages rooms and matchmaking,
  - orchestrates LLM conversations,
  - enforces moderation and safety,
  - and captures experiment data.
- **LLM Hosting & Knowledge** – external intelligence sources (OpenAI, Enron email archive via RAG).
- **Data, Auth & Messaging** – Supabase for storage and realtime sync, Resend for emails.

This aligns conceptually with the original target diagram (Web Frontend UI ⇄ Application Backend ⇄ LLM Hosting / External Systems), but uses the actual components present in this codebase.

---

## 2. Module Cheat Sheet (for Engineers)

This table ties each high‑level box to the main implementation areas so developers can go from the diagram straight to code.

### 2.1 Web Frontend UI

| Box in Diagram             | Main Areas in Code                  | Examples                                                                         |
|----------------------------|-------------------------------------|----------------------------------------------------------------------------------|
| **Debate & Chat Interfaces** | `app/chat/**`                      | `app/chat/1v1/page.tsx`, `app/chat/2v1/page.tsx`, `app/chat/team-vs-team/page.tsx`, `app/chat/enron/page.tsx`, `app/chat/scotobot/page.tsx` |
| **Onboarding & Surveys**  | `app/signup/**`, `app/login/**`, `app/enron/**`, `app/scotobot/**` | Signup, consent, demographics, pre‑/post‑survey pages                           |
| **Room Lobby & Researcher Views** | `app/rooms/page.tsx`          | Lobby, room selection, researcher‑style overviews                                |
| **Confederate Portals**   | `app/chat/1v1-human/confederate/page.tsx`, `app/chat/llm-vs-confederate/page.tsx` | Direct links for human confederates                                             |

### 2.2 Application Backend

| Box in Diagram                       | Main Areas in Code                          | Responsibilities                                                                 |
|--------------------------------------|---------------------------------------------|----------------------------------------------------------------------------------|
| **Room & Matchmaking Engine**       | `app/api/rooms/<type>/join/route.ts`, `app/api/rooms/[roomId]/**` | Creates/joins rooms, assigns participants, manages room lifecycle.              |
| **Chat Orchestration Engine**       | `app/api/chat/route.ts`, `app/api/chat/team-vs-team/route.ts`      | Builds prompts, selects personas, calls LLMs, writes messages to Supabase.      |
| **Moderation & Safety Layer**       | `app/api/moderate/route.ts`                 | Screens user messages before they reach LLMs; enables moderator interventions.  |
| **Experiment & Data Capture Service** | `app/api/survey/route.ts`, `app/api/exit-survey/route.ts`, `app/api/evaluate-position/route.ts`, `lib/opinion-analyzer.ts`, `lib/opinion-tracker.ts` | Stores survey responses, tracks stance and opinion change over time.            |

### 2.3 LLM Hosting & Knowledge

| Box in Diagram                 | Main Areas in Code                  | Notes                                                                           |
|--------------------------------|-------------------------------------|---------------------------------------------------------------------------------|
| **OpenAI (LLM provider)**      | `app/api/chat/route.ts`, `app/api/chat/team-vs-team/route.ts`, `app/api/moderate/route.ts`, `app/api/evaluate-position/route.ts` | All LLM calls (debate, moderation, stance eval, RAG router) currently use OpenAI. |
| **Enron RAG Email Archive**    | `app/api/chat/route.ts`, `app/chat/enron/page.tsx` | External RAG API providing email‑archive context for Enron whaling sessions.   |

### 2.4 Data, Auth & Messaging

| Box in Diagram                     | Main Areas in Code              | Responsibilities                                                                |
|------------------------------------|---------------------------------|---------------------------------------------------------------------------------|
| **Supabase (DB, Realtime, Auth)** | `lib/supabaseClient.ts`, SQL files, all `app/api/**` using Supabase | Stores rooms, messages, users, surveys; powers realtime message updates.       |
| **Resend (Transactional Email)**  | Email‑related API routes, `lib/email-service.ts` | Sends verification and status emails.                                          |

---

## 3. How to Use This Diagram

- **For executives**: focus on the four big boxes and captions. The key story is that HABIT has a dedicated backend that manages rooms, orchestrates LLMs, and captures experimental data, all on top of standard web UI and managed services.
- **For engineers**: use the module cheat sheet to jump from the conceptual boxes into the concrete Next.js routes and `lib/` modules when implementing new room types, personas, or data pipelines.

