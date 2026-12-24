# Backend (Supabase) — entrega 1 de 4

Esta pasta guarda o banco de dados do Empty-Bus: tabelas, regras de acesso (RLS) e testes.
**Nesta versão o app ainda não usa o backend**: nada muda para quem usa o site.

## O que a migração cria (`migrations/20261224120000_base.sql`)

| Objeto | Para quê | Quem acessa |
|---|---|---|
| `profiles` | nome, telefone, endereço e caminho da foto | só o dono (ler e editar) |
| `favorites` | linhas favoritas (máx. 400 por usuário) | só o dono |
| `rides` | viagem em andamento (vale 3 h; horário do servidor) | leitura e remoção só pelo dono; gravação só pelas funções `board_ride` e `change_ride_posture` |
| bucket `avatars` | foto de perfil (privada, até 500 KB, só JPEG) | só o dono, em `<id>/foto.jpg` |

O perfil é criado automaticamente no cadastro (gatilho em `auth.users`). Excluir a conta apaga tudo em cascata.
O papel `anon` não tem acesso a nenhuma tabela. **Nunca** coloque a chave `service_role` no repositório ou no app.

## Como aplicar (projeto de desenvolvimento primeiro)

1. No Supabase, abra o projeto **dev** → *SQL Editor* → *New query*.
2. Cole o conteúdo de `migrations/20261224120000_base.sql` e clique em *Run*. Pode rodar de novo sem problema (é idempotente).
3. Confira em *Table Editor* que `profiles`, `favorites` e `rides` aparecem com o cadeado (RLS) ligado, e em *Storage* o bucket `avatars` privado.
4. Só depois de validar no dev, repita no projeto de produção.

## Como rodar os testes (opcional, local)

Precisa de PostgreSQL 15+ e do cliente `psql`. Aponte para um servidor **de teste**; o script recria o banco `emptybus_test` a cada execução.

```
PGHOST=127.0.0.1 PGPORT=5432 PGUSER=postgres python3 supabase/tests/run_rls_tests.py
```

`tests/shim.sql` imita só o necessário do Supabase (papéis, `auth.users`, `auth.uid()`, `storage`). **Nunca rode o shim num projeto Supabase real.**
São 65 verificações: dois usuários e um anônimo, limites, erros esperados e auditorias gerais (RLS em todas as tabelas, nenhuma função executável pelo anônimo).
