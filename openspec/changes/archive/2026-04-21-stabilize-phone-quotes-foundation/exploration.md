## Exploration: stabilize-phone-quotes-foundation

### Current State
The project has partial stabilization work but is not yet production-ready. Core pieces exist (`AuthProvider`, `StoreProvider`, `quotationApi` client, Zod contracts, API routes for `calculate`, `parse-social`, `save`, and `load/[id]`), but key reliability and deployment requirements from the change artifacts are still incomplete or inconsistent.

Notable observations:
- `app/quotes/page.tsx` still performs direct browser-side Supabase reads for recent quotations, image assets, and reference prices.
- API surface is incomplete vs design (`/api/quotations`, `/api/quotations/[id]`, `/api/quotations/reference-price` are missing).
- Wizard fallback assets expected by code (`/quotation-wizard/_generic/{step}.svg`) are missing; only `public/quotation-wizard/{1..4}.svg` exist.
- Supabase schema artifacts are in severe drift:
  - `supabase/migrations/20260420_init_schema.sql` defines a generic/English quotation schema.
  - `lib/supabase/schema.types.ts` expects a different Spanish/store-scoped schema.
  - runtime payloads in `app/quotes/page.tsx`/`save` route use fields that do not match migration.
- TypeScript hardening not applied (`allowJs: true`, `strict: false`).
- Deployment/docs artifacts are missing (`.env.example`, `vercel.json`, `docs/agent-configuration.md`, `supabase/seed.sql`).
- OpenSpec project scaffolding is incomplete (`openspec/config.yaml`, `openspec/specs/`, `state.yaml`, `tasks.md` missing).

### Affected Areas
- `lib/supabase/client.ts` — browser client exists and is env-guarded; no fallback mock path despite README claiming one.
- `lib/supabase/server.ts` — SSR client factory exists and is reused.
- `lib/server-session.ts` — central helper exists, but store scope is simplified (`tienda_asignada || null`), no `operator_store_access` resolution.
- `app/api/quotations/calculate/route.ts` — typed + validated; uses session helper.
- `app/api/quotations/parse-social/route.ts` — typed + validated; uses session helper.
- `app/api/quotations/save/route.ts` — uses `supabase as any`; bypasses schema safety and inserts payload likely mismatched with DB schema.
- `app/api/quotations/load/[id]/route.ts` — loads by id but endpoint shape differs from design direction.
- `lib/api/quotation-client.ts` — only supports calculate/parse/save/load; no list/update/reference-price clients.
- `app/quotes/page.tsx` — mixed architecture (API + direct Supabase), incomplete mode/API separation, no typed API list/reference-price path.
- `components/erp/quotation-wizard.tsx` — UX improved and API-backed step calculation exists; fallback strategy not fully implemented (no generic assets/template fallback state machine).
- `public/quotation-wizard/` — missing required generic step asset set.
- `supabase/migrations/20260420_init_schema.sql` vs `lib/supabase/schema.types.ts` — hard schema/type mismatch.
- `README.md` — outdated setup guidance and references missing SQL scripts.

### Approaches
1. **Contract-first stabilization (recommended)** — freeze and align one canonical contract (DB schema ↔ TS types ↔ API contracts ↔ UI payloads) before further UI/deploy work.
   - Pros:
     - Removes highest-risk source of failure (schema drift).
     - Enables strict TS and meaningful tests.
     - Reduces rework in P3/P4/P5.
   - Cons:
     - Frontloads difficult refactor work.
     - Requires explicit migration strategy for existing environments.
   - Effort: High

2. **UI/docs-first patching** — fix visible UX/docs/deploy artifacts first, leave schema/API normalization later.
   - Pros:
     - Faster visible progress.
     - Easier short-term demos.
   - Cons:
     - Leaves core data reliability unresolved.
     - High chance of rework when schema/API are corrected.
   - Effort: Medium

### Recommendation
Use **Contract-first stabilization** in strict sequence:
1) schema + type alignment,
2) API surface completion and route normalization,
3) page migration off direct Supabase,
4) wizard asset hardening,
5) docs/deploy finalization.

Reason: current blockers are foundational (schema/API mismatch), and every later phase depends on these contracts being coherent.

### Risks
- Migration/type drift may cause runtime insert/load failures and invalid response parsing.
- Mixed direct-Supabase + API architecture can produce inconsistent auth/store scoping.
- Missing wizard fallback assets can break guided flow visuals.
- Enabling strict TS may surface broad nullability/type gaps across UI and API.
- Missing OpenSpec baseline artifacts (`config/specs/state/tasks`) can break SDD phase continuity.

### Ready for Proposal
Yes — but with conflicts to resolve immediately:
1) reconcile proposal/design/spec endpoint conventions (`save/load` vs RESTful `/api/quotations` + `[id]`),
2) define canonical DB schema and regenerate `schema.types.ts`,
3) restore missing OpenSpec root artifacts to enforce Strict TDD workflow.
