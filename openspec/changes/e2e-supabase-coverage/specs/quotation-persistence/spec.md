# Delta for quotation-persistence

## ADDED Requirements

### Requirement: Pilot-critical quotation flows have smoke E2E coverage

The system MUST maintain smoke E2E coverage for the manual, wizard, and social quotation flows that exercise real persistence behavior.

#### Scenario: Persisted quotation flows are covered
- GIVEN deterministic quotation fixtures and an authenticated seller session
- WHEN the smoke E2E suite executes manual, wizard, and social flows
- THEN each flow asserts the expected saved or loaded quotation outcome
- AND failures are attributable to the real browser, API, or persistence contract

### Requirement: E2E quotation data is isolated and recoverable

The system SHALL isolate E2E quotation records with deterministic fixture naming and a cleanup strategy suitable for staging reuse.

#### Scenario: Test data can be identified and cleaned
- GIVEN a smoke run creates quotation records in staging
- WHEN fixture data is reviewed after the run
- THEN E2E-created records are uniquely identifiable from pilot data
- AND the documented cleanup path can remove or reset them safely
