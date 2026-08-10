# Operator Session Context Specification

## Purpose

Replace demo-only auth, store, and session stubs with real operator identity and store resolution for client and server flows.

## Requirements

### Requirement: Client auth context reflects Supabase session

The system MUST expose authenticated operator identity from Supabase to client components instead of hard-coded demo data.

#### Scenario: Logged-in operator context is available
- GIVEN a valid Supabase browser session exists
- WHEN a client component reads `useAuth()`
- THEN it receives the current operator id, name, role, and assigned store from real session-backed data
- AND unauthenticated state is explicit rather than silently defaulting to demo values

#### Scenario: Missing session blocks protected quotation actions
- GIVEN no valid operator session exists
- WHEN the user attempts to calculate, save, load, or update quotations
- THEN protected API routes return 401 with a typed error body
- AND the UI can redirect or prompt for authentication

### Requirement: Store context resolves real effective store

The system MUST resolve the effective store from authenticated operator data and available store records rather than returning a constant placeholder.

#### Scenario: Seller is scoped to assigned store
- GIVEN an operator role restricted to one store
- WHEN store context is computed
- THEN the effective store equals the assigned store
- AND quotation queries use that store scope consistently

#### Scenario: Multi-store operator can resolve broader scope
- GIVEN an operator allowed to view multiple stores or all stores
- WHEN store context is computed
- THEN the effective store is derived from real store data and current selection rules
- AND downstream API requests receive the resolved store scope

### Requirement: Server session uses shared session contract

The system SHALL use a single server-side session helper that returns typed Supabase access and authenticated operator metadata.

#### Scenario: Server helper returns typed session context
- GIVEN an API route requires session data
- WHEN it calls the server session helper
- THEN it receives a typed result containing auth state, operator info, and Supabase client access
- AND routes do not instantiate ad hoc mock users
