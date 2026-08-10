# Delta for operator-session-context

## ADDED Requirements

### Requirement: E2E session bootstrap is deterministic and guarded

The system MUST provide a deterministic bootstrap contract for E2E seller sessions and MUST NOT expose test-only session shortcuts outside explicitly enabled test execution.

#### Scenario: Reusable authenticated state is generated for E2E
- GIVEN staging credentials or an approved bootstrap helper for a controlled seller account
- WHEN E2E auth setup runs
- THEN the suite receives reusable authenticated browser state for that seller
- AND downstream tests start from a known operator identity and store assignment

#### Scenario: Test bootstrap is unavailable in normal runtime
- GIVEN the app is running outside approved E2E bootstrap conditions
- WHEN a test-only auth bootstrap path is requested
- THEN the system rejects the request or omits the helper
- AND production or normal local operators cannot use it for sign-in bypass
