# Tasks: Stabilize Phone Quotes Foundation

## Phase 1: Schema and contract baseline

- [x] 1.1 Normalize `supabase/migrations/20260420_init_schema.sql` and `supabase/seed.sql` to the canonical quotation/store/session schema.
- [x] 1.2 Align typed contracts in `lib/supabase/schema.types.ts`, `lib/api/contracts.ts`, and `lib/api/mappers.ts` with the stabilized payload model.
- [x] 1.3 Enable strict TS gates in `tsconfig.json` (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `useUnknownInCatchVariables`) and remove `allowJs`.

## Phase 2: API and session consolidation

- [x] 2.1 Consolidate canonical quotation routes in `app/api/quotations/route.ts`, `app/api/quotations/[id]/route.ts`, and `app/api/quotations/reference-price/route.ts`.
- [x] 2.2 Keep temporary compatibility wrappers in `app/api/quotations/save/route.ts` and `app/api/quotations/load/[id]/route.ts` while the client uses canonical handlers.
- [x] 2.3 Centralize typed server auth/session resolution in `lib/server-session.ts`, `lib/session/session-user.ts`, and `lib/supabase/server.ts`.
- [x] 2.4 Add route/session verification for 401, validation errors, multi-store resolution, and typed helper return paths in `tests/session-user.test.ts` or new route tests.

## Phase 3: Quotes page API-only flow

- [x] 3.1 Migrate `app/quotes/page.tsx` to `lib/api/quotation-client.ts` for calculate, parse, save/create, load, update, and recent list operations.
- [x] 3.2 Extract UX wiring into `components/quotes/mode-switcher.tsx` and `components/quotes/recent-quotations.tsx`, preserving visible mode and loading state hooks in the page.
- [x] 3.3 Add behavioral UI tests for API-backed calculate/parse flows plus visible loading/error feedback, not only source-string assertions.

## Phase 4: Wizard asset resilience

- [x] 4.1 Add the generic fallback SVG bundle under `public/quotation-wizard/_generic/*.svg` for every wizard step.
- [x] 4.2 Keep `components/erp/quotation-wizard.tsx` resilient for unknown models and missing assets without blank-state failures.
- [x] 4.3 Extract shared asset resolution to `lib/quotation-wizard/assets.ts` or document the accepted design deviation, then add a runtime fallback behavior test.

## Phase 5: Documentation, deploy readiness, and closure

- [x] 5.1 Document setup and bootstrap in `README.md`, `.env.example`, `docs/agent-configuration.md`, and the Supabase artifacts.
- [x] 5.2 Add deployment/config evidence for `vercel.json` and required security headers/CSP, or document the blocker and remediation in project docs.
- [x] 5.3 Strengthen weak implementation-coupled tests, close remaining spec-scenario gaps, rerun `sdd-verify`, and archive only after a green verification report.
