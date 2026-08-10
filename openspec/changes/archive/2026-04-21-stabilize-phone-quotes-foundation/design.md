# Design: Stabilize Phone Quotes Foundation

## Technical Approach

Move `app/quotes/page.tsx` from browser-side Supabase access to a typed API layer under `app/api/quotations/**`, centralize auth/session/store resolution in `lib/supabase/*` + `lib/server-session.ts`, and make the wizard resilient with local SVG fallbacks in `public/quotation-wizard/**`. P1 delivers reliability; P2 aligns schema/contracts; P3 refines UX; P4/P5 document and prepare deploy.

## Architecture Overview

```text
QuotesPage/QuotationWizard ──▶ lib/api/quotation-client.ts ──▶ app/api/quotations/*
        │                              │                            │
        └──── local mode/loading ──────┘                            ▼
   AuthProvider/StoreProvider ◀──── lib/server-session.ts ◀── Supabase SSR client
                                                                │
                                                                ├─ auth.users
                                                                └─ public.{profiles,stores,quotations,quotation_rules,quotation_image_assets,products}
```

Quotation flow: `save/load/calculate/parse` = UI event → `apiFetch<TReq,TRes>()` → Zod validation in route → store-scoped query/engine call → typed JSON response. Session flow: browser client listens to Supabase auth; API routes call one shared `getServerSession()` helper; store scope resolves from `profiles.role`, `profiles.assigned_store_id`, and `operator_store_access`.

## Architecture Decisions

| Decision | Options | Choice / Rationale |
|---|---|---|
| API boundary | direct browser Supabase vs route handlers | Use route handlers so auth, validation, store scoping, and error format are SINGLE-SOURCE. |
| Auth model | keep demo stubs vs Supabase SSR | Use `@supabase/ssr` for shared browser/server session handling; current stubs violate spec. |
| Wizard assets | database-only assets vs public SVG bundle | Keep DB overrides, but baseline all steps with checked-in `public/quotation-wizard/_generic/{step}.svg`. |
| Store scope | constant `Todas` vs derived scope | Compute effective scope from profile + store-access rows; sellers stay pinned to assigned store. |
| TS hardening | `strict: false` vs incremental strictness | Enable `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `useUnknownInCatchVariables`; fix contracts instead of hiding nullability. |

## Implementation Details by Phase

### Phase 1: Reliability

- **Wizard images**
  - Create `public/quotation-wizard/_generic/{modelo,capacidad,bateria,face_id,pantalla,historial_piezas,pantalla_cambiada,detalles_fisicos,caja_original}.svg`.
  - Optional model overrides live at `public/quotation-wizard/{model-slug}/{step}.svg`.
  - Add `lib/quotation-wizard/assets.ts` with `resolveWizardAsset(model, step, assetsMap)` and a `FALLBACK_STEP_IMAGE` map.
  - In `components/erp/quotation-wizard.tsx`, track `imageState: 'primary' | 'generic' | 'template'`; after `onError`, degrade once to generic, then render inline SVG template.

```ts
const fallbackByStep: Record<StepKey, string> = { /* ... */ }
function nextAsset(current: string, step: StepKey) {
  return current.includes('/_generic/') ? null : fallbackByStep[step]
}
```

- **API integration**
  - Add `lib/api/contracts.ts`, `lib/api/errors.ts`, `lib/api/quotation-client.ts`.
  - Replace `createClient().from(...)` calls in `app/quotes/page.tsx` with `quotationApi.{listRecent,getReferencePrice,calculate,parseSocial,save,getById,update}`.

```ts
export async function apiFetch<TReq, TRes>(url: string, init?: RequestInit & { body?: TReq }): Promise<TRes> {
  const res = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) }, body: init?.body ? JSON.stringify(init.body) : undefined })
  const json = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError((json as ApiErrorBody)?.error.message ?? 'Request failed', res.status, json)
  return json as TRes
}
```

- **Auth / store / session**
  - Replace `lib/auth-context.tsx` and `lib/store-context.tsx` with providers.
  - Add `lib/supabase/browser.ts`, `lib/supabase/server.ts`, `lib/session/contracts.ts`, `components/providers/app-providers.tsx` and wrap `app/layout.tsx`.

```ts
export async function getServerSession() {
  const supabase = await createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { supabase, session: null, profile: null, storeScope: null }
  const profile = await fetchProfile(supabase, user.id)
  return { supabase, session: user, profile, storeScope: resolveStoreScope(profile) }
}
```

- **TypeScript**
  - `tsconfig.json`: `allowJs:false`, `strict:true`, `noUncheckedIndexedAccess:true`, `exactOptionalPropertyTypes:true`, `noImplicitOverride:true`, `useUnknownInCatchVariables:true`.

### Phase 2: Supabase hardening / schema

Create `supabase/migrations/20260420_init_schema.sql`:

```sql
create table public.stores (id uuid primary key default gen_random_uuid(), code text not null unique, name text not null unique, active boolean not null default true, created_at timestamptz not null default now());
create table public.profiles (id uuid primary key references auth.users(id) on delete cascade, full_name text not null, role text not null check (role in ('admin','manager','seller')), assigned_store_id uuid references public.stores(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.operator_store_access (profile_id uuid not null references public.profiles(id) on delete cascade, store_id uuid not null references public.stores(id) on delete cascade, primary key (profile_id, store_id));
create table public.products (id uuid primary key default gen_random_uuid(), modelo text not null, tienda uuid not null references public.stores(id), gb integer check (gb in (64,128,256,512,1024)), precio_venta numeric(10,2) not null check (precio_venta > 0));
create table public.quotation_rules (id uuid primary key default gen_random_uuid(), active boolean not null default true, model text not null, question_key text not null, operator text not null check (operator in ('eq','lt','lte','gt','gte','contains','truthy','falsy')), match_value text, deduction_type text not null check (deduction_type in ('percent','fixed')), deduction_value numeric(10,4) not null check (deduction_value >= 0), priority integer not null default 100, notes text, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.quotation_image_assets (id uuid primary key default gen_random_uuid(), model text not null, question_key text not null, asset_path text not null check (asset_path like '/quotation-wizard/%'), active boolean not null default true, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(model, question_key));
create table public.quotations (id uuid primary key default gen_random_uuid(), operator_id uuid not null references public.profiles(id), store_id uuid not null references public.stores(id), fecha date not null, cliente_nombre text not null, cliente_cedula text not null, vendedor_nombre text not null, imei char(15) not null check (imei ~ '^\d{15}$'), modelo text not null, gb integer not null check (gb in (64,128,256,512,1024)), bateria integer not null check (bateria between 0 and 100), precio_venta_referencia numeric(10,2) not null check (precio_venta_referencia > 0), precio_recepcion numeric(10,2) not null check (precio_recepcion >= 0), puntaje numeric(3,1) not null check (puntaje between 0 and 10), detalles jsonb not null default '{}'::jsonb, observaciones text, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index quotations_store_created_idx on public.quotations(store_id, created_at desc);
create index quotations_operator_created_idx on public.quotations(operator_id, created_at desc);
create index products_model_store_idx on public.products(modelo, tienda);
```

Seed sample data in `supabase/seed.sql`: 2 stores, 3 profiles, a seller-store mapping, product prices, rules, generic image rows.

## API Contracts / Validation

- `POST /api/quotations/calculate` → `CalculateQuotationRequest` / `CalculateQuotationResponse`
- `POST /api/quotations/parse-social` → `ParseSocialRequest` / `ParseSocialResponse`
- `GET /api/quotations?limit=20` / `POST /api/quotations` for list/create
- `GET /api/quotations/[id]` / `PUT /api/quotations/[id]`
- `GET /api/quotations/reference-price?model=`

All routes return:

```ts
type ApiErrorBody = { error: { code: 'UNAUTHORIZED'|'VALIDATION_ERROR'|'NOT_FOUND'|'DB_ERROR'|'INTERNAL_ERROR'; message: string; fieldErrors?: Record<string,string[]> } }
```

Validate with Zod at route entry; map DB rows in `lib/api/mappers.ts`; never return raw Supabase errors.

## UX Refinement

Create `components/quotes/mode-switcher.tsx` for the three modes, with icon + helper text + active badge. Wizard keeps full-width hero; manual/social share an “operational” shell. Mobile: sticky mode switcher, wizard portal only under `max-width: 767px`, tables become card rows in `components/quotes/recent-quotations.tsx`.

## Implementation Order / Testing

1. Add contracts/types/errors. 2. Add Supabase browser/server/session helpers. 3. Add schema migration + seed. 4. Build list/create/load/update/reference-price routes. 5. Refactor `app/quotes/page.tsx` to API client. 6. Add wizard asset resolver/fallback SVGs. 7. Add providers in `app/layout.tsx`. 8. Apply UX refinements.

Critical path: schema → session helper → API routes → page refactor. Testing milestones: unit (`quotation-engine`, new validators, asset resolver), integration (`app/api/quotations/*` with mock session), UI smoke (`QuotationWizard` fallback + loading/error states), regression for seller vs admin store scope.

## File Changes

| File | Action | Description |
|---|---|---|
| `openspec/changes/stabilize-phone-quotes-foundation/design.md` | Create | This design artifact |
| `lib/api/{contracts,errors,quotation-client,mappers}.ts` | Create | Shared API typing and fetch wrapper |
| `lib/supabase/{browser,server}.ts` | Create | SSR-safe client factories |
| `lib/session/contracts.ts` | Create | User/store session types |
| `components/providers/app-providers.tsx` | Create | Auth + store providers for layout |
| `components/quotes/{mode-switcher,recent-quotations}.tsx` | Create | UX refinement extraction |
| `lib/quotation-wizard/assets.ts` | Create | Asset resolution/template fallback |
| `app/api/quotations/route.ts` | Create | List/create quotations |
| `app/api/quotations/[id]/route.ts` | Create | Load/update quotation |
| `app/api/quotations/reference-price/route.ts` | Create | Store-scoped product lookup |
| `app/api/quotations/{calculate,parse-social}/route.ts` | Modify | Typed validation + error envelope + session helper |
| `app/quotes/page.tsx` | Modify | Replace browser Supabase calls, add loading/error mode states |
| `components/erp/quotation-wizard.tsx` | Modify | Fallback image state + mobile refinements |
| `lib/{auth-context,store-context,server-session,types}.ts*` | Modify | Real providers/session/schema-safe types |
| `app/layout.tsx`, `tsconfig.json`, `package.json` | Modify | providers + strict TS + dependency cleanup |
| `public/quotation-wizard/**`, `supabase/migrations/20260420_init_schema.sql`, `supabase/seed.sql` | Create | Asset baseline and DB bootstrap |

## Open Questions

- [ ] Confirm whether multi-store operators need a UI selector in P1 or can default to first allowed store until P3.
