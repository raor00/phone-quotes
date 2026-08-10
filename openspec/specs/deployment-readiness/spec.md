# Deployment Readiness Specification

## Purpose

Define the schema, typing, environment, and deployment contract required to run the standalone quotes app in production.

## Requirements

### Requirement: Database schema is explicit and reproducible

The system MUST define its quotation-related schema in versioned Supabase SQL migrations with constraints and indexes that match application payloads.

#### Scenario: Fresh environment can provision required tables
- GIVEN a new Supabase project
- WHEN `20260420_init_schema.sql` is applied
- THEN all required quotation, rule, asset, product, and session-supporting tables exist with keys, constraints, and indexes
- AND schema names and column types match the application contracts

### Requirement: Application types align with schema and API contracts

The system MUST maintain typed Supabase schema definitions and typed request/response models for quotation APIs.

#### Scenario: API payloads are schema-safe
- GIVEN a route receives invalid or incomplete payload data
- WHEN request validation runs
- THEN the route returns a typed 4xx error response
- AND valid payloads map to declared TypeScript and database types without `any` fallbacks

#### Scenario: Strict TypeScript flags gate unsafe code
- GIVEN stricter TypeScript settings are enabled
- WHEN the codebase is typechecked
- THEN demo stubs, nullable hazards, and untyped API payload paths are surfaced as actionable errors
- AND approved strictness flags are documented in project config

### Requirement: Deployment contract is documented

The system SHOULD document environment variables, agent/runtime configuration, troubleshooting, and Vercel deployment expectations.

#### Scenario: Operator can set up the project from docs
- GIVEN a new developer or deploy target
- WHEN they follow `README.md`, `.env.example`, and `docs/agent-configuration.md`
- THEN they can configure required variables, understand agent orchestration, and run migrations without external tribal knowledge

#### Scenario: Production build risks are identified before deploy
- GIVEN the current `vercel.json` and app configuration
- WHEN deployment readiness is reviewed
- THEN required config changes and known production build blockers are documented
- AND unresolved issues are listed with remediation guidance
