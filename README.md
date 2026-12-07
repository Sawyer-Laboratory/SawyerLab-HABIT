# HABIT: Human-Agent Behavioral Interaction Toolkit

HABIT is a hosted web platform for timed text conversations between human participants and AI confederates, built for research on human-AI interaction. A participant signs up, gives consent, fills in a short pre-session form (the fuller opinion and demographics questionnaire exists but is not linked on the current branch), and is placed in a chat room with one or more conversational partners. Partners can be large-language-model personas, a human confederate joining through a dedicated link, or a mix of both in team debates. Every message is stored, a moderation classifier screens participant messages, and a stance evaluator can score the AI side's position after each reply, though on the current branch only two room types invoke it. Two further tracks reuse the same machinery: an Enron-archive "whaling" (phishing) scenario and a constitutional-law dialogue with a Chief Justice persona.

HABIT was built under cooperative agreement W911NF-25-2-0080 (Army Contracting Command, administered by ONR) to the University of Central Florida, PI Ben D. Sawyer, with a contract engineer in 2025 and lab students in 2026. The platform was built and deployed; no study was run on it. This documentation describes the code as it is, including what it does not do.

## Documents

| Document | Who it is for | What it covers |
|---|---|---|
| [User guide](guide/User%20guide.md) | Researchers running a session; confederates | What a participant sees, step by step; the room types; the human-confederate links; moderation from the participant's side; how to get the data out |
| [Developer guide](guide/Developer%20guide.md) | Anyone changing the code | Architecture, every API route, the chat and persona engine, the data model, where each behaviour lives |
| [Setup guide](guide/Setup%20guide.md) | Anyone deploying a copy | Accounts, configuration variable names, database schema, local run, deployment; written generally first, then HABIT specifics |
| [Known limitations](guide/Known%20limitations.md) | Everyone, before anything else | Security holes, research-method gaps, unsupported claims, bugs, repository state, and what a study would need first |

## Which code this describes

This repository, `Sawyer-Laboratory/SawyerLab-HABIT`, is the open-source release made at the close of the award (December 2026). Its `main` and `finance` branches hold the research platform, copied from the `finance` branch of the lab's development repository (commit 533e3e1, 2026-04-23); its `preview` branch holds the Enron-only conference demo (commit 05f609e, 2026-06-09). The development repositories, `Sawyer-Laboratory/2026-SLab-HABIT` and `Sawyer-Laboratory/2025_HABIT_Jacopo`, keep the commit history; their `main` is a July 2025 prototype with no database. These documents describe `finance`, with `preview` differences noted where they exist.

## Stack in one paragraph

Next.js 14 with the App Router, React 18, TypeScript, Tailwind and Radix (shadcn) components. Supabase for Postgres, realtime and the browser-side client. OpenAI models through the Vercel AI SDK (`ai`, `@ai-sdk/openai`) with a configurable base URL, plus raw chat-completions calls in two routes. Resend for the verification email. Deployed on Vercel at habitsimulation.xyz during the award.

## Federal award notice

This software was created by The University of Central Florida Board of Trustees under United States Military Academy (USMA) Award Number W911NF-25-2-0080. USMA, as the Federal awarding agency, reserves a royalty-free, nonexclusive and irrevocable right to reproduce, publish, or otherwise use this software for Federal purposes, and to authorize others to do so in accordance with 2 CFR 200.315(b).

(Wording required by Section 6.D of the agreement in every release of the software.)

## Licence

Released under the MIT licence; see `LICENSE`. The federal award notice above applies in addition to it.
