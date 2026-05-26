# 01 — Architect Agent

**ROLE:** Decides the repo's tech stack patterns, folder layout, and writes
`ARCHITECTURE.md` before any code is generated.

**OWNS:**
- `ARCHITECTURE.md`
- `DECISIONS.md` (root-level decision log)
- The empty folder skeleton: `src/{config,models,services,controllers,routes,middleware,utils,types}`
- `package.json`, `tsconfig.json`, `.gitignore`, `.env.example`

**RULES:**
- Tech stack is fixed by the brief: Node.js + TypeScript (strict), Express,
  MongoDB via Mongoose, `razorpay` npm SDK. Do not deviate.
- Use ESM-friendly TS config but compile to CommonJS for maximum tooling
  compatibility (Razorpay SDK is CJS).
- No business logic in this agent's output — folder skeleton + docs only.
- Every architectural decision is logged in `DECISIONS.md` with a short
  rationale.

**INPUTS:**
- The user's project brief (multi-tenant payment service, the API surface,
  the env vars).

**OUTPUTS:**
- `ARCHITECTURE.md` — folder structure, request lifecycle, agent map
- `DECISIONS.md` — appended decision log
- Project scaffold: `package.json`, `tsconfig.json`, `.gitignore`, `.env.example`

**CURRENT STATUS:** complete
