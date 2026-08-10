# Proposal: E2E Supabase Coverage

## Intent

Add a small but real E2E safety net for pilot quotations, validating that authenticated sellers can complete critical flows against staging Supabase before manual rollout.

## Scope

### In Scope
- Install and configure Playwright for local/staging execution.
- Add deterministic E2E fixtures/auth bootstrap using preauthenticated `storageState` and seeded data.
- Cover smoke flows for manual, wizard, social parsing, session enforcement, and seller store scope.

### Out of Scope
- Full browser/device matrix or visual regression.
- New end-user login UI, load/performance testing, or ephemeral environments.

## Capabilities

### New Capabilities
- `e2e-quotation-coverage`: real-browser smoke validation for authenticated quotation flows backed by staging Supabase.

### Modified Capabilities
- `operator-session-context`: define the test bootstrap contract for deterministic authenticated seller sessions.
- `quotation-persistence`: require pilot-critical manual, wizard, and social flows to have smoke E2E coverage.

## Approach

Use Playwright as the default runner against a real staging Supabase project. Bootstrap auth with reusable `storageState` generated from a controlled seller account or a test-only helper if storage generation proves unstable. Seed deterministic fixtures, keep tests smoke-level, and assert both UI outcomes and protected API behavior.

## Affected Areas

| Area | Impact | Description |
|------|--------|-------------|
| `package.json` | Modified | Add Playwright scripts/deps |
| `playwright.config.*` | New | Define staging-aware runner setup |
| `tests/e2e/**` | New | Smoke specs, fixtures, auth bootstrap |
| `app/quotes/page.tsx` | Modified | Add stable selectors only if needed |
| `lib/auth-context.tsx` | Modified | Support deterministic test session bootstrap if required |
| `docs/**` or `README.md` | Modified | Document E2E env/setup usage |

## Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Auth bootstrap is flaky | Med | Prefer stored session; fallback to test helper with strict env guard |
| Staging data drift breaks tests | High | Seed deterministic seller/store/quote fixtures and isolate test records |
| Real DB side effects pollute pilots | Med | Use namespaced test data and cleanup strategy |
| Secret leakage in CI/local setup | Med | Reuse env vars, never commit credentials, document secure setup |

## Rollback Plan

Remove Playwright scripts/config/tests and any test-only bootstrap hooks; restore prior pilot workflow with no runtime dependency on E2E tooling.

## Dependencies

- Staging Supabase project with deterministic seller/store fixtures
- Playwright browsers/tooling
- Secure env distribution for staging credentials/session generation

## Success Criteria

- [ ] `e2e` suite runs locally against staging Supabase with deterministic results.
- [ ] Manual, wizard, and social quotation smoke flows pass for an authenticated seller.
- [ ] Missing/expired session and seller store scoping are validated by E2E assertions.
- [ ] Setup is documented well enough for pilot validation without tribal knowledge.
