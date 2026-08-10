# Quotation Persistence Specification

## Purpose

Stabilize quotation capture so wizard, manual, and social flows use typed API contracts, recover from missing assets, and persist quotations reliably.

## Requirements

### Requirement: Wizard assets fail safely

The system MUST provide a renderable illustration for every wizard step, even when a model-specific asset is missing or the model is unknown.

#### Scenario: Missing model asset falls back to generic step asset
- GIVEN the wizard resolves an asset path for a model-step pair with no matching SVG
- WHEN the step illustration is rendered or image loading fails
- THEN the UI uses `/public/quotation-wizard/_generic/{step}.svg`
- AND the wizard remains interactive without console-breaking runtime errors

#### Scenario: Unknown model still shows guidance
- GIVEN the operator selects or pastes a model outside the known catalog
- WHEN the wizard computes its visual state
- THEN the wizard uses a generic/unknown visual profile and fallback SVG
- AND quotation answers can still be applied to the manual form

### Requirement: Quotes page uses API-backed quotation operations

The quotes page MUST use API endpoints, not direct browser-side Supabase queries or local-only calculations, for calculate, parse-social, save, load, and quotation read/update actions.

#### Scenario: Manual or wizard calculation goes through API
- GIVEN an operator has model, price, battery, faults, and answers
- WHEN the page requests a quotation calculation
- THEN it sends a typed payload to `/api/quotations/calculate`
- AND it renders the typed response or a user-visible API error state

#### Scenario: Social parsing uses server contract
- GIVEN pasted social text
- WHEN the operator runs analysis
- THEN the page calls `/api/quotations/parse-social` with typed input
- AND warnings, missing fields, and parsed values come only from the API response

### Requirement: Quotations persist through typed endpoints

The system MUST create, list, fetch, and update quotations through typed API endpoints backed by Supabase persistence.

#### Scenario: Save quotation successfully
- GIVEN a valid quotation draft and authenticated operator context
- WHEN the page submits to `/api/quotations/save`
- THEN the API stores a schema-valid quotation row and returns the created record identifier
- AND the recent quotations list refreshes from API data

#### Scenario: Load and update an existing quotation
- GIVEN an existing quotation identifier
- WHEN the client calls `/api/quotations/load` or `/api/quotations/{id}`
- THEN the API returns typed quotation records or a typed not-found error
- AND PUT updates only valid mutable quotation fields

### Requirement: Quotation workflow exposes loading and mode state

The system SHOULD make wizard, manual, and social modes visually distinct and show explicit loading/error feedback for quotation operations.

#### Scenario: Active mode is visually clear
- GIVEN the quotes page is open on desktop or mobile
- WHEN the operator switches between wizard, manual, and social modes
- THEN the header and active panel clearly identify the current mode
- AND inactive modes do not obscure the active workflow

#### Scenario: Network activity is visible
- GIVEN a quotation API request is pending or fails
- WHEN the page is waiting for data
- THEN the relevant controls show loading or disabled states
- AND the operator sees a recoverable inline or toast error message
