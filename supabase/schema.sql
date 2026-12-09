-- MenuNova schema. Applied to the live project as migration menunova_core_schema.
-- The API uses the service-role key. Row level security is enabled with no
-- anon policies, so browser clients cannot read password hashes.

create extension if not exists pgcrypto;

create table public.admins (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  password_hash text not null,
  updated_at timestamptz default now()
);

create table public.password_resets (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references public.admins(id) on delete cascade,
  restaurant_id uuid,
  token text unique not null,
  expires_at timestamptz not null,
  used boolean default false
);

create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner text,
  email text,
  phone text,
  address text,
  password text,
  pin text,
  is_premium boolean default false,
  status text default 'active',
  service_mode text not null default 'waiter' check (service_mode in ('self_service', 'waiter')),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.password_resets
  add column if not exists restaurant_id uuid;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'password_resets_restaurant_id_fkey'
      and conrelid = 'public.password_resets'::regclass
  ) then
    alter table public.password_resets
      add constraint password_resets_restaurant_id_fkey
      foreign key (restaurant_id) references public.restaurants(id) on delete cascade;
  end if;
end
$$;

create table public.menus (
  restaurant_id uuid primary key references public.restaurants(id) on delete cascade,
  foods jsonb default '[]'::jsonb,
  updated_at timestamptz default now()
);

create table public.orders_new (
  id uuid primary key default gen_random_uuid(),
  restaurant_id text not null,
  order_data jsonb not null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index orders_new_restaurant_id_idx on public.orders_new (restaurant_id);

create table public.reset_requests (
  id uuid primary key default gen_random_uuid(),
  status text default 'pending',
  requested_at timestamptz default now()
);

create table public.reviews (
  id text primary key,
  rating int,
  message text,
  author text,
  "table" text,
  "restaurantId" text,
  timestamp timestamptz default now()
);

create table public.tables (
  id uuid primary key default gen_random_uuid(),
  restaurant_id text
);

create table public.staff (
  id uuid primary key default gen_random_uuid(),
  restaurant_id text
);

create table public.kitchen (
  id uuid primary key default gen_random_uuid(),
  restaurant_id text
);

create table public.inventory (
  id uuid primary key default gen_random_uuid(),
  restaurant_id text
);

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  restaurant_id text
);

create table public.waiter_calls (
  id uuid primary key default gen_random_uuid(),
  restaurant_id text,
  table_number text,
  message text,
  status text default 'pending',
  created_at timestamptz default now()
);

alter table public.admins enable row level security;
alter table public.password_resets enable row level security;
alter table public.restaurants enable row level security;
alter table public.menus enable row level security;
alter table public.orders_new enable row level security;
alter table public.reset_requests enable row level security;
alter table public.reviews enable row level security;
alter table public.tables enable row level security;
alter table public.staff enable row level security;
alter table public.kitchen enable row level security;
alter table public.inventory enable row level security;
alter table public.campaigns enable row level security;
alter table public.waiter_calls enable row level security;

create table if not exists public.attendance_records (
  id text primary key,
  restaurant_id text not null,
  staff_id text,
  staff_name text,
  staff_role text,
  photo text,
  timestamp timestamptz,
  date text,
  time text,
  status text,
  checked_in boolean default true,
  created_at timestamptz default now()
);

alter table public.attendance_records enable row level security;
