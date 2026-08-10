# Proposal: Stabilize Phone Quotes Foundation

## Intent

Stabilize the app from its ACTUAL state: partial progress exists, but schema drift, split API conventions, direct page-level Supabase reads, missing wizard assets, and absent deploy artifacts still block production readiness.

## Scope

### In Scope
- Normalize DB schema, generated types, and API payloads first.
- Consolidate quotation routes into one REST surface and migrate the page to API-only data access.
- Complete wizard fallback assets, then finish docs/deploy artifacts.
- Execute under Strict TDD: write/update failing specs/tests before each phase implementation.

### Out of Scope
- Pricing-rule redesign, new business features, RBAC expansion.
- Large UI redesign beyond stabilization UX fixes.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `quotation-persistence`: normalize schema, unify REST routes, API-only page flow.
- `operator-session-context`: enforce one typed server/client session contract.
- `deployment-readiness`: add missing env, migration, seed, deploy, and operator docs.

## Approach

Use contract-first stabilization in strict order: schema → API → page migration → assets → docs/deploy → verification. DO NOT patch UI around broken contracts.

## Affected Areas

| Area | Impact | Description |
|------|--------|-------------|
| `supabase/migrations/*`, `supabase/seed.sql`, `lib/supabase/schema.types.ts` | Modified | canonical schema + regenerated types |
| `app/api/quotations/**`, `lib/api/**`, `lib/server-session.ts` | Modified/New | unified REST routes, validation, typed errors |
| `app/quotes/page.tsx` | Modified | remove direct Supabase access; consume API only |
| `components/erp/quotation-wizard.tsx`, `public/quotation-wizard/**` | Modified/New | complete fallback assets and recovery flow |
| `README.md`, `.env.example`, `vercel.json`, `docs/**` | New/Modified | deploy and operator documentation |

## Phases

| Phase | Effort | Depends | Goal |
|------|--------|---------|------|
| P1 Schema normalization | 2-3d | None | Align migration, seed, generated TS types, and quotation payload model |
| P2 API consolidation | 2-3d | P1 | Replace `save/load` split with RESTful `/api/quotations`, `/api/quotations/[id]`, `/reference-price` |
| P3 `page.tsx` API-only migration | 1-2d | P2 | Remove browser-side Supabase reads; use typed API client everywhere |
| P4 Wizard asset completion | 1d | P3 | Add missing generic assets and resilient fallback state machine |
| P5 Docs + deploy readiness | 1-1.5d | P1-P4 | Add `.env.example`, deploy config, migration/seed docs, operator guidance |
| P6 Verification + archive | 0.5-1d | P1-P5 | Run spec/test verification, update artifacts, archive only after green evidence |

## Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Hidden schema/data drift breaks inserts/reads | High | freeze canonical schema in P1; regenerate types; validate fixtures |
| Route migration breaks existing callers | Med | add compatibility map, migrate client in P3, then remove legacy paths |
| Strict TDD slows short-term velocity | Med | phase-by-phase red/green cycle with narrow test scope |
| Strict TS exposes broad nullable debt | Med | enable/fix incrementally after contract updates |
| Missing deploy knowledge causes environment mismatch | Med | document env contract and seed/migration flow in P5 |

## Rollback Plan

Ship phase-by-phase. Revert schema/API changes independently, keep legacy routes behind temporary compatibility wrappers until P3 is complete, and delay deploy artifacts without touching quotation rules.

## Dependencies

- Supabase project access and migration execution path.
- Agreement that Strict TDD remains mandatory for all stabilization phases.

## Success Criteria

- [ ] Schema, generated types, and runtime payloads match with no `any` bypasses.
- [ ] All quotation operations run through the consolidated API surface only.
- [ ] `app/quotes/page.tsx` has no direct Supabase data access.
- [ ] Wizard assets never fail blank for supported/unknown models.
- [ ] Docs and deploy artifacts are sufficient for clean setup, verification, and archive.
