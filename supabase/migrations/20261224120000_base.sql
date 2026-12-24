-- Empty-Bus: base do backend (item 3.1 do error.md, entrega 1 de 4)
--
-- Cria as tabelas do usuário, liga RLS em todas, dá só os privilégios mínimos e cria o bucket privado de fotos.
-- O app AINDA NÃO usa nada daqui (a entrega 2 troca o login). Rode uma vez por projeto, primeiro no de desenvolvimento
-- (SQL Editor do Supabase > colar > Run). É seguro rodar de novo: tudo usa "if not exists" / "drop ... if exists".
--
-- Regra de ouro: toda tabela do schema public TEM de ter RLS ligada. No Supabase, tabelas novas já nascem com privilégios
-- amplos para anon e authenticated; por isso este arquivo revoga tudo e concede só o necessário, coluna a coluna.

begin;

-- ---------------------------------------------------------------- utilitários
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
revoke all on function public.set_updated_at() from public, anon, authenticated;

-- ---------------------------------------------------------------- profiles
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 2 and 80),
  phone       text check (phone is null or (phone ~ '^[0-9 ()+-]+$' and char_length(regexp_replace(phone, '\D', '', 'g')) between 10 and 11)),
  address     text check (address is null or char_length(address) <= 200),
  photo_path  text check (photo_path is null or photo_path = id::text || '/foto.jpg'),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table public.profiles enable row level security;

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

revoke all on public.profiles from public, anon, authenticated;
grant select on public.profiles to authenticated;
grant update (name, phone, address, photo_path) on public.profiles to authenticated;

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles for select to authenticated
  using ((select auth.uid()) = id);
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
-- Sem política (e sem privilégio) de insert/delete: o perfil nasce pelo gatilho abaixo e some junto com a conta (cascade).

-- Perfil criado no cadastro. O nome vem dos metadados enviados pelo cliente, então é tratado como dado não confiável.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_name text;
begin
  v_name := left(btrim(regexp_replace(coalesce(new.raw_user_meta_data ->> 'name', ''), '[[:cntrl:]]', '', 'g')), 80);
  if char_length(v_name) < 2 then
    v_name := left(btrim(regexp_replace(split_part(coalesce(new.email, ''), '@', 1), '[[:cntrl:]]', '', 'g')), 80);
  end if;
  if char_length(v_name) < 2 then
    v_name := 'Usuário';
  end if;
  insert into public.profiles (id, name) values (new.id, v_name);
  return new;
end $$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- favorites
create table if not exists public.favorites (
  user_id    uuid not null references auth.users (id) on delete cascade,
  line_id    text not null check (line_id ~ '^[A-Za-z0-9._-]{1,12}$'),
  created_at timestamptz not null default now(),
  primary key (user_id, line_id)
);
alter table public.favorites enable row level security;

revoke all on public.favorites from public, anon, authenticated;
grant select, delete on public.favorites to authenticated;
grant insert (user_id, line_id) on public.favorites to authenticated;

drop policy if exists favorites_select_own on public.favorites;
create policy favorites_select_own on public.favorites for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists favorites_insert_own on public.favorites;
create policy favorites_insert_own on public.favorites for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists favorites_delete_own on public.favorites;
create policy favorites_delete_own on public.favorites for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Limite por usuário (o feed tem 400 linhas): impede encher a tabela.
create or replace function public.limit_favorites()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.favorites where user_id = new.user_id) >= 400 then
    raise exception 'limite de favoritos atingido' using errcode = '54000';
  end if;
  return new;
end $$;
revoke all on function public.limit_favorites() from public, anon, authenticated;

drop trigger if exists favorites_limit on public.favorites;
create trigger favorites_limit before insert on public.favorites
  for each row execute function public.limit_favorites();

-- ---------------------------------------------------------------- rides (a viagem atual: "estou nesta linha")
-- Uma por usuário. O cliente NÃO grava direto: só pelas funções abaixo, que usam a hora do servidor.
create table if not exists public.rides (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  line_id    text not null check (line_id ~ '^[A-Za-z0-9._-]{1,12}$'),
  posture    text not null check (posture in ('seated', 'standing')),
  started_at timestamptz not null default now()
);
alter table public.rides enable row level security;

revoke all on public.rides from public, anon, authenticated;
grant select, delete on public.rides to authenticated;

-- A viagem vale por 3 horas (mesma regra do app): depois disso ela deixa de aparecer.
drop policy if exists rides_select_own_active on public.rides;
create policy rides_select_own_active on public.rides for select to authenticated
  using ((select auth.uid()) = user_id and started_at > now() - interval '3 hours');
drop policy if exists rides_delete_own on public.rides;
create policy rides_delete_own on public.rides for delete to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.board_ride(p_line text, p_posture text)
returns public.rides language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_row public.rides;
begin
  if v_uid is null then
    raise exception 'não autenticado' using errcode = '28000';
  end if;
  insert into public.rides (user_id, line_id, posture, started_at)
  values (v_uid, p_line, p_posture, now())
  on conflict (user_id) do update
    set line_id = excluded.line_id, posture = excluded.posture, started_at = excluded.started_at
  returning * into v_row;
  return v_row;
end $$;

create or replace function public.change_ride_posture(p_posture text)
returns public.rides language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_row public.rides;
begin
  if v_uid is null then
    raise exception 'não autenticado' using errcode = '28000';
  end if;
  update public.rides set posture = p_posture
   where user_id = v_uid and started_at > now() - interval '3 hours'
  returning * into v_row;
  if not found then
    raise exception 'sem viagem ativa' using errcode = 'P0002';
  end if;
  return v_row;
end $$;

revoke all on function public.board_ride(text, text) from public, anon;
revoke all on function public.change_ride_posture(text) from public, anon;
grant execute on function public.board_ride(text, text) to authenticated;
grant execute on function public.change_ride_posture(text) to authenticated;

-- ---------------------------------------------------------------- fotos (bucket privado)
-- Um arquivo por usuário: <id do usuário>/foto.jpg (o app já converte a foto para JPEG).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 512000, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = 512000, allowed_mime_types = array['image/jpeg'];

drop policy if exists avatars_select_own on storage.objects;
create policy avatars_select_own on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and name = (select auth.uid())::text || '/foto.jpg');
drop policy if exists avatars_insert_own on storage.objects;
create policy avatars_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and name = (select auth.uid())::text || '/foto.jpg');
drop policy if exists avatars_update_own on storage.objects;
create policy avatars_update_own on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and name = (select auth.uid())::text || '/foto.jpg')
  with check (bucket_id = 'avatars' and name = (select auth.uid())::text || '/foto.jpg');
drop policy if exists avatars_delete_own on storage.objects;
create policy avatars_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and name = (select auth.uid())::text || '/foto.jpg');

commit;
