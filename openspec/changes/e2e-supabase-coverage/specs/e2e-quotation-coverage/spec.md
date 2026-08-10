# E2E Quotation Coverage Specification

## Purpose

Define the minimum real-browser smoke coverage required to validate pilot quotation flows against staging Supabase.

## Requirements

### Requirement: Authenticated quotation smoke flows run against staging

The system MUST execute smoke E2E coverage for authenticated seller quotation flows against a staging Supabase environment.

#### Scenario: Seller completes critical quotation flows
- GIVEN a deterministic authenticated seller session and seeded staging fixtures
- WHEN the E2E suite runs the manual, wizard, and social quotation journeys
- THEN each journey reaches a user-visible success state backed by real API responses
- AND each created test record is namespaced to the E2E run

#### Scenario: Quotation smoke suite stays intentionally small
- GIVEN pilot validation is the goal
- WHEN E2E coverage is reviewed
- THEN the suite includes only critical smoke paths for quotation capture and persistence
- AND non-critical visual or matrix coverage remains out of scope

### Requirement: Session and store guardrails are validated end to end

The system SHALL verify expired session behavior and seller store scoping through browser-level E2E assertions.

#### Scenario: Missing or expired session is rejected
- GIVEN no valid authenticated session is available
- WHEN a protected quotation flow is opened or submitted
- THEN the user sees the authentication failure path
- AND protected requests do not succeed

#### Scenario: Seller remains scoped to assigned store
- GIVEN a seller fixture assigned to one store
- WHEN the seller creates or loads quotations in E2E
- THEN only records inside the assigned store scope are accessible
- AND cross-store leakage is not exposed in the UI flow
