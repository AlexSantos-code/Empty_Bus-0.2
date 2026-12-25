-- Empty-Bus: o perfil guarda só nome (e foto). Telefone e endereço não serão coletados.
-- Rode DEPOIS de 20261224120000_base.sql. Pode rodar de novo sem problema.
begin;

-- remove a permissão de editar as colunas antes de apagá-las (e as colunas, se ainda existirem)
revoke update on public.profiles from authenticated;
grant update (name, photo_path) on public.profiles to authenticated;

alter table public.profiles drop column if exists phone;
alter table public.profiles drop column if exists address;

commit;
