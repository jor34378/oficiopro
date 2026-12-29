-- OficioPro — Schema PostgreSQL / Supabase con Row Level Security (RLS)
-- Incluye: profiles, item_catalog, budgets, materiales en JSONB, anticipos y planes.

create extension if not exists "pgcrypto";

-- 1. Función auxiliar para actualizar updated_at automáticamente
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 2. Tabla de perfiles de emisores y estado de suscripción
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  business_name text not null default '',
  full_name text not null default '',
  trade_specialty text not null default '',
  cuit_dni text not null default '',
  phone text not null default '',
  email text not null default '',
  address text not null default '',
  zone text not null default '',
  logo_data_url text not null default '',
  alias_cbu text not null default '',
  currency text not null default 'ARS',
  usd_to_ars_rate numeric(12, 2) not null default 1200,
  default_validity_days integer not null default 15 check (default_validity_days >= 1 and default_validity_days <= 365),
  show_validity_default boolean not null default true,
  exclude_materials_default boolean not null default false,
  show_payment_terms_default boolean not null default true,
  default_payment_terms text not null default '50% de seña al aprobar el presupuesto y 50% al finalizar el trabajo.',
  plan_tier text not null default 'free' check (plan_tier in ('free', 'pro', 'business')),
  plan_status text not null default 'active' check (plan_status in ('active', 'trialing', 'past_due', 'canceled')),
  mp_preapproval_id text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.profiles
  add column if not exists mp_preapproval_id text not null default '';

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- 3. Catálogo de trabajos recurrentes
create table if not exists public.item_catalog (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text not null default '',
  unit text not null default 'unidad',
  suggested_price numeric(14, 2) not null default 0 check (suggested_price >= 0),
  category text not null default 'General',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_item_catalog_user_id on public.item_catalog(user_id);

create trigger trg_item_catalog_updated_at
  before update on public.item_catalog
  for each row execute function public.set_updated_at();

-- 4. Presupuestos (con ítems de trabajo, lista de materiales en JSONB y organización de números)
create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  budget_number text not null,
  status text not null default 'borrador' check (status in ('borrador', 'enviado', 'aprobado', 'rechazado')),
  client_name text not null,
  client_cuit_dni text not null default '',
  client_phone text not null default '',
  client_zone text not null default '',
  client_address text not null default '',
  title text not null default '',
  items jsonb not null default '[]'::jsonb,
  materials jsonb not null default '[]'::jsonb,
  materials_mode text not null default 'list_only' check (materials_mode in ('list_only', 'with_prices')),
  discount_amount numeric(14, 2) not null default 0 check (discount_amount >= 0),
  discount_reason text not null default '',
  incluir_iva boolean not null default false,
  validity_days integer not null default 15 check (validity_days >= 1 and validity_days <= 365),
  fecha_vencimiento date,
  show_validity boolean not null default true,
  exclude_materials_note boolean not null default false,
  show_payment_terms boolean not null default true,
  payment_terms text not null default '',
  notes text not null default '',
  anticipo_monto numeric(14, 2) not null default 0 check (anticipo_monto >= 0),
  anticipo_cobrado boolean not null default false,
  subtotal numeric(14, 2) not null default 0,
  iva_amount numeric(14, 2) not null default 0,
  total numeric(14, 2) not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.budgets
  add column if not exists materials_mode text not null default 'list_only' check (materials_mode in ('list_only', 'with_prices'));

alter table public.budgets
  add column if not exists client_cuit_dni text not null default '';

create index if not exists idx_budgets_user_id_created on public.budgets(user_id, created_at desc);
create index if not exists idx_budgets_status on public.budgets(user_id, status);
create unique index if not exists uq_budgets_user_budget_number on public.budgets(user_id, budget_number);

create trigger trg_budgets_updated_at
  before update on public.budgets
  for each row execute function public.set_updated_at();

-- 5. Seguridad Row Level Security (RLS) estricta por user_id
alter table public.profiles enable row level security;
alter table public.item_catalog enable row level security;
alter table public.budgets enable row level security;

-- Políticas para profiles
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = user_id);
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = user_id);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "profiles_delete_own" on public.profiles
  for delete using (auth.uid() = user_id);

-- Políticas para item_catalog
create policy "item_catalog_select_own" on public.item_catalog
  for select using (auth.uid() = user_id);
create policy "item_catalog_insert_own" on public.item_catalog
  for insert with check (auth.uid() = user_id);
create policy "item_catalog_update_own" on public.item_catalog
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "item_catalog_delete_own" on public.item_catalog
  for delete using (auth.uid() = user_id);

-- Políticas para budgets
create policy "budgets_select_own" on public.budgets
  for select using (auth.uid() = user_id);
create policy "budgets_insert_own" on public.budgets
  for insert with check (auth.uid() = user_id);
create policy "budgets_update_own" on public.budgets
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "budgets_delete_own" on public.budgets
  for delete using (auth.uid() = user_id);
