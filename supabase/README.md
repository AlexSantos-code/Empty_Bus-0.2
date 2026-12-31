# Backend (Supabase) — entregas 1 a 4 de 4

Esta pasta guarda o banco de dados do Empty-Bus: tabelas, regras de acesso (RLS) e testes.
Desde a v0.2.27 o app usa o **Supabase Auth** para cadastro, login e recuperação de senha. Desde a v0.2.28, linhas favoritas, paradas favoritas, viagem atual e foto também ficam na conta (o navegador guarda só uma cópia).

## O que a migração cria (`migrations/20261224120000_base.sql`)

| Objeto | Para quê | Quem acessa |
|---|---|---|
| `profiles` | nome e caminho da foto (telefone e endereço saíram na migração 2) | só o dono (ler; editar só nome e foto) |
| `favorites` | linhas favoritas (máx. 400 por usuário) | só o dono |
| `favorite_stops` | paradas favoritas do mapa (máx. 500 por usuário) | só o dono |
| `rides` | viagem em andamento (vale 3 h; horário do servidor) | leitura e remoção só pelo dono; gravação só pelas funções `board_ride` e `change_ride_posture` |
| bucket `avatars` | foto de perfil (privada, até 500 KB, só JPEG) | só o dono, em `<id>/foto.jpg` |

O perfil é criado automaticamente no cadastro (gatilho em `auth.users`). Excluir a conta apaga tudo em cascata.
O papel `anon` não tem acesso a nenhuma tabela. **Nunca** coloque a chave `service_role` no repositório ou no app.

## Como aplicar (projeto de desenvolvimento primeiro)

Cada arquivo de `migrations/` roda **uma vez, na ordem do nome**:

1. `20261224120000_base.sql` (tabelas, regras de acesso e bucket de fotos)
2. `20261224180000_perfil_so_nome.sql` (remove telefone e endereço do perfil)
3. `20261224230000_paradas_favoritas.sql` (tabela das paradas favoritas; códigos de linha de até 20 caracteres)
4. `20261225100000_excluir_conta.sql` (função `delete_my_account`: o usuário exclui a própria conta; não precisa de chave `service_role` nem de Edge Function)
5. `20261230100000_excluir_conta_login_recente.sql` (a exclusão só vale com a senha digitada há menos de 5 minutos, conferida pelo servidor)

Para cada um: no Supabase, projeto **dev** → *SQL Editor* → *New query* → cole o arquivo → *Run*. Depois confira no *Table Editor* que `profiles`, `favorites`, `favorite_stops` e `rides` têm o cadeado (RLS) ligado e que `profiles` só tem `id`, `name`, `photo_path`, `created_at` e `updated_at`; em *Storage*, o bucket `avatars` privado. Só depois de validar no dev, repita no projeto de produção.

## Configuração do Auth (painel do Supabase)

Em **Authentication**:

- **Sign In / Providers > Email**: *Confirm email* ligado; senha mínima **8** e exigir letras e números.
- **URL Configuration**: *Site URL* = endereço do Vercel; em *Redirect URLs*, adicione `https://SEU-SITE.vercel.app/**`, o endereço dos previews (`https://*-SEU-USUARIO.vercel.app/**`) e `http://localhost:5173/**`. O app usa `redirect_to = <endereço>/` (sem `#`), e os links dos e-mails voltam com `?code=...`.
- **Emails**: o envio embutido do Supabase é só para testes (poucos e-mails por hora). Para uso real, configure um SMTP próprio. O texto dos e-mails (*Confirm signup*, *Reset password*) pode ser traduzido ali.

## Como rodar os testes (opcional, local)

Precisa de PostgreSQL 15+ e do cliente `psql`. Aponte para um servidor **de teste**; o script recria o banco `emptybus_test` a cada execução.

```
PGHOST=127.0.0.1 PGPORT=5432 PGUSER=postgres python3 supabase/tests/run_rls_tests.py
```

`tests/shim.sql` imita só o necessário do Supabase (papéis, `auth.users`, `auth.uid()`, `storage`). **Nunca rode o shim num projeto Supabase real.**
São 101 verificações: dois usuários e um anônimo, limites, erros esperados e auditorias gerais (RLS em todas as tabelas, nenhuma função executável pelo anônimo).
