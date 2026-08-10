-- canonical schema for phone-quotes stabilization
-- aligned with app contracts and lib/supabase/schema.types.ts

create extension if not exists "pgcrypto";

create table public.stores (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null unique,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role text not null check (role in ('admin', 'manager', 'seller')),
  assigned_store_id uuid references public.stores(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.operator_store_access (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  primary key (profile_id, store_id)
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  modelo text not null,
  tienda uuid not null references public.stores(id),
  gb integer check (gb in (64, 128, 256, 512, 1024)),
  precio_venta numeric(10, 2) not null check (precio_venta > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.quotation_rules (
  id uuid primary key default gen_random_uuid(),
  active boolean not null default true,
  model text not null,
  question_key text not null,
  operator text not null check (operator in ('eq','lt','lte','gt','gte','contains','truthy','falsy')),
  match_value text,
  deduction_type text not null check (deduction_type in ('percent','fixed')),
  deduction_value numeric(10, 4) not null check (deduction_value >= 0),
  priority integer not null default 100,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.quotation_image_assets (
  id uuid primary key default gen_random_uuid(),
  model text not null,
  question_key text not null,
  asset_path text not null check (asset_path like '/quotation-wizard/%'),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (model, question_key)
);

create table public.quotations (
  id uuid primary key default gen_random_uuid(),
  operator_id uuid not null references public.profiles(id),
  store_id uuid not null references public.stores(id),
  fecha date not null,
  cliente_nombre text not null,
  cliente_cedula text not null,
  vendedor_nombre text not null,
  imei char(15) not null check (imei ~ '^\d{15}$'),
  modelo text not null,
  gb integer not null check (gb in (64, 128, 256, 512, 1024)),
  bateria integer not null check (bateria between 0 and 100),
  precio_venta_referencia numeric(10, 2) not null check (precio_venta_referencia > 0),
  precio_recepcion numeric(10, 2) not null check (precio_recepcion >= 0),
  puntaje numeric(3, 1) not null check (puntaje between 0 and 10),
  detalles jsonb not null default '{}'::jsonb,
  observaciones text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index quotations_store_created_idx on public.quotations (store_id, created_at desc);
create index quotations_operator_created_idx on public.quotations (operator_id, created_at desc);
create index products_model_store_idx on public.products (modelo, tienda);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger set_products_updated_at
before update on public.products
for each row execute function public.set_updated_at();

create trigger set_rules_updated_at
before update on public.quotation_rules
for each row execute function public.set_updated_at();

create trigger set_assets_updated_at
before update on public.quotation_image_assets
for each row execute function public.set_updated_at();

create trigger set_quotations_updated_at
before update on public.quotations
for each row execute function public.set_updated_at();
