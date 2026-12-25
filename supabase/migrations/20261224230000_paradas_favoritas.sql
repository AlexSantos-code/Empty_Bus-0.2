-- Empty-Bus, entrega 3: paradas favoritas na conta e códigos de linha mais longos.
-- Rode DEPOIS de 20261224180000_perfil_so_nome.sql. Pode rodar de novo sem problema.
begin;

-- Duas linhas do feed (METRO_CENTRO1 e METRO_CENTRO2) têm 13 caracteres: o limite de 12 as recusaria.
alter table public.favorites drop constraint if exists favorites_line_id_check;
alter table public.favorites add constraint favorites_line_id_check check (line_id ~ '^[A-Za-z0-9._-]{1,20}$');
alter table public.rides drop constraint if exists rides_line_id_check;
alter table public.rides add constraint rides_line_id_check check (line_id ~ '^[A-Za-z0-9._-]{1,20}$');

-- ---------------------------------------------------------------- favorite_stops (paradas favoritas do mapa)
create table if not exists public.favorite_stops (
  user_id    uuid not null references auth.users (id) on delete cascade,
  stop_id    text not null check (stop_id ~ '^[A-Za-z0-9._-]{1,20}$'),
  created_at timestamptz not null default now(),
  primary key (user_id, stop_id)
);
alter table public.favorite_stops enable row level security;

revoke all on public.favorite_stops from public, anon, authenticated;
grant select, delete on public.favorite_stops to authenticated;
grant insert (user_id, stop_id) on public.favorite_stops to authenticated;

drop policy if exists favorite_stops_select_own on public.favorite_stops;
create policy favorite_stops_select_own on public.favorite_stops for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists favorite_stops_insert_own on public.favorite_stops;
create policy favorite_stops_insert_own on public.favorite_stops for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists favorite_stops_delete_own on public.favorite_stops;
create policy favorite_stops_delete_own on public.favorite_stops for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Limite por usuário (o feed tem milhares de paradas): impede encher a tabela.
create or replace function public.limit_favorite_stops()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.favorite_stops where user_id = new.user_id) >= 500 then
    raise exception 'limite de paradas favoritas atingido' using errcode = '54000';
  end if;
  return new;
end $$;
revoke all on function public.limit_favorite_stops() from public, anon, authenticated;

drop trigger if exists favorite_stops_limit on public.favorite_stops;
create trigger favorite_stops_limit before insert on public.favorite_stops
  for each row execute function public.limit_favorite_stops();

commit;
