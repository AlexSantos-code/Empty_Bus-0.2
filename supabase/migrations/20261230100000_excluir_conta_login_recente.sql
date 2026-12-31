-- Empty-Bus, item 3.8: excluir a conta exige senha digitada há pouco, conferida pelo SERVIDOR.
-- Rode DEPOIS de 20261225100000_excluir_conta.sql. Pode rodar de novo sem problema.
--
-- O token de acesso traz em "amr" como e quando a pessoa se autenticou. A hora de emissão (iat) não serve,
-- porque muda a cada renovação do token. O app já pede a senha e refaz o login logo antes de chamar a função.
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
  if not exists (
    select 1
    from jsonb_array_elements(coalesce((select auth.jwt()) -> 'amr', '[]'::jsonb)) as a
    where a ->> 'method' = 'password'
      and (a ->> 'timestamp')::numeric >= extract(epoch from now()) - 300
  ) then
    raise exception 'confirme a senha de novo' using errcode = '28000';
  end if;
  delete from auth.users where id = (select auth.uid());
end $$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

commit;
