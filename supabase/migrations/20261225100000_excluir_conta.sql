-- Empty-Bus, entrega 4 (LGPD): o usuário exclui a própria conta.
-- Rode DEPOIS de 20261224230000_paradas_favoritas.sql. Pode rodar de novo sem problema.
--
-- Apagar a linha em auth.users leva junto, em cascata, perfil, favoritos, paradas favoritas e viagem.
-- A foto (arquivo no bucket "avatars") é removida pelo app, pela API do Storage, ANTES desta chamada:
-- apagar arquivos por SQL deixaria o arquivo órfão no armazenamento.
-- Não precisa de chave service_role nem de Edge Function: a função roda com o dono do banco (security definer)
-- e só consegue apagar a conta de quem a chama (auth.uid()).
begin;

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'não autenticado' using errcode = '28000';
  end if;
  delete from auth.users where id = (select auth.uid());
end $$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

commit;
