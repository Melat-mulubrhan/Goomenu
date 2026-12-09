create extension if not exists pgcrypto;

alter table public.password_resets
  add column if not exists restaurant_id uuid;

update public.password_resets
set token = encode(digest(token, 'sha256'), 'hex');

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
