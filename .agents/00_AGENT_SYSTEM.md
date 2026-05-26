# Agent System — bolo-paisa

This repository is built and maintained by a coordinated set of single-purpose
agents. Each agent has narrow ownership and hard boundaries; collaboration
happens through artifacts (markdown decision docs, generated source files, and
the typed module surface), not by reaching into another agent's files.

## Purpose

`bolo-paisa` is a standalone, multi-tenant Razorpay payment microservice
written in Node.js + TypeScript. It has no frontend. It exposes a small REST
API that any external site (e.g. buildspace.so, dimssu.com) can call to:

1. Create a Razorpay order
2. Verify a payment signature after the Razorpay modal closes
3. Receive Razorpay webhooks
4. Query payment history

## Agents

| #  | Agent                | Owns                                            |
|----|----------------------|-------------------------------------------------|
| 01 | Architect            | Repo layout, tech choices, ARCHITECTURE.md      |
| 02 | Schema Agent         | MongoDB models, SCHEMA_DECISIONS.md             |
| 03 | Razorpay Master      | `src/services/razorpay.service.ts`              |
| 04 | Backend Master       | routes, controllers, middleware, app/server     |
| 05 | Config Agent         | `sources.config.json`, `src/config/`            |
| 06 | Security Agent       | CORS, origin allowlist, rate limit, sanitize    |
| 07 | QA Agent             | `QA_REPORT.md`, audit + remediation             |

## Execution Order

Agents run in a strict topological order. Later agents may only read
artifacts produced by earlier ones.

1. **Architect (01)** writes `ARCHITECTURE.md` and seeds the folder skeleton.
2. **Schema Agent (02)** writes `src/models/SCHEMA_DECISIONS.md` and the Mongoose
   models in `src/models/`.
3. **Config Agent (05)** writes `sources.config.json` and `src/config/` with
   boot-time validation.
4. **Razorpay Master (03)** writes `src/services/razorpay.service.ts`.
5. **Security Agent (06)** writes middleware in `src/middleware/`.
6. **Backend Master (04)** writes controllers, routes, `app.ts`, `server.ts`.
7. **QA Agent (07)** audits the full repo, writes `QA_REPORT.md`, and fixes
   any failing checks.

## Collaboration Rules

- **No agent redefines a Mongoose model.** Only the Schema Agent writes files
  in `src/models/`. Every other agent imports from there.
- **No agent reads `RAZORPAY_KEY_SECRET` directly.** Only the Razorpay Master
  reads it (via the Config Agent's typed env loader). Controllers never see it.
- **No agent edits `sources.config.json` shape.** Only the Config Agent
  defines its schema and the validator. Other agents read sources via the
  typed `getSource(sourceId)` helper.
- **No agent silently disables security.** The Security Agent's middleware is
  the only place CORS, origin checking, and rate limiting are defined.
- **The QA Agent is the only agent allowed to touch any file to fix
  cross-cutting issues** — and only as part of an audit pass logged in
  `QA_REPORT.md`.

## Status Tracking

Each agent file carries a `CURRENT STATUS` field at the bottom. Update it as
the agent's work progresses through `pending → in_progress → complete`.

## Invocation

Agents are conceptual: a single Claude session reads `00_AGENT_SYSTEM.md` and
then each agent file in order, performing that agent's work before moving on.
Restoring context in a future session means re-reading these files; the rules
written here are the source of truth.
