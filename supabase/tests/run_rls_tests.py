#!/usr/bin/env python3
"""Testes das regras de acesso (RLS) da migração base, com dois usuários, num Postgres de teste.

Precisa de um servidor PostgreSQL 15+ acessível com superusuário e do cliente `psql` (sem bibliotecas Python extras).
Configure pelas variáveis padrão do Postgres: PGHOST, PGPORT, PGUSER (padrão: 127.0.0.1, 5432, postgres).
Ele recria o banco `emptybus_test` a cada execução. NUNCA aponte para um banco de verdade.

    python3 supabase/tests/run_rls_tests.py
"""
import json
import time
import os
import re
import subprocess
import sys
import uuid
from pathlib import Path

AQUI = Path(__file__).resolve().parent
MIGRACAO = AQUI.parent / 'migrations' / '20261224120000_base.sql'
MIGRACAO2 = AQUI.parent / 'migrations' / '20261224180000_perfil_so_nome.sql'
MIGRACAO3 = AQUI.parent / 'migrations' / '20261224230000_paradas_favoritas.sql'
MIGRACAO4 = AQUI.parent / 'migrations' / '20261225100000_excluir_conta.sql'
MIGRACAO5 = AQUI.parent / 'migrations' / '20261230100000_excluir_conta_login_recente.sql'
SHIM = AQUI / 'shim.sql'
DB = 'emptybus_test'
ENV = {**os.environ, 'PGHOST': os.environ.get('PGHOST', '127.0.0.1'), 'PGUSER': os.environ.get('PGUSER', 'postgres')}
if 'PGPORT' not in ENV:
    ENV['PGPORT'] = '5432'

A, B = str(uuid.uuid4()), str(uuid.uuid4())
resultados = []


def psql(sql, db=DB, role=None, uid=None, claims=None):
    """Roda `sql` numa transação, como `role` (anon/authenticated) e com o usuário `uid` no JWT. -> (sqlstate|None, linhas)"""
    cab = ['\\set VERBOSITY verbose', 'begin;']
    if role:
        cab.append(f'set local role {role};')
    if uid:
        cab.append(f"set local request.jwt.claim.sub = '{uid}';")
    if claims is not None:
        cab.append(f"set local request.jwt.claims = '{json.dumps(claims)}';")
    r = subprocess.run(['psql', '-X', '-q', '-A', '-t', '-F', '|', '-v', 'ON_ERROR_STOP=1', '-d', db, '-f', '-'],
                       input='\n'.join(cab) + '\n' + sql.strip().rstrip(';') + ';\ncommit;\n', capture_output=True, text=True, env=ENV)
    m = re.search(r'ERROR:\s+(\w{5}):', r.stderr)
    return (m.group(1) if m else ('ERRO?' if r.returncode else None)), [x for x in r.stdout.splitlines() if x != '']


def ck(nome, ok, extra=''):
    resultados.append(bool(ok))
    print(('OK   ' if ok else 'FAIL ') + nome + (f'  [{extra}]' if not ok and extra else ''))


def como(uid, sql):  # usuário logado
    return psql(sql, role='authenticated', uid=uid)


def excluir(uid, *amr):  # chama delete_my_account com os métodos de login (método, segundos atrás)
    agora = int(time.time())
    return psql('select public.delete_my_account()', role='authenticated', uid=uid,
                claims={'sub': uid, 'amr': [{'method': m, 'timestamp': agora - s} for m, s in amr]})


def anonimo(sql):
    return psql(sql, role='anon')


def negado(res):  # sem privilégio (42501) ou bloqueado pela política (também 42501) ou zero linhas
    return res[0] == '42501' or (res[0] is None and res[1] == [])


def main():
    adm = lambda sql, db='postgres': psql(sql, db=db)
    for cmd in (f'drop database if exists {DB}', f'create database {DB}'):  # fora de transação
        r = subprocess.run(['psql', '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-d', 'postgres', '-c', cmd], capture_output=True, text=True, env=ENV)
        if r.returncode:
            sys.exit('não consegui preparar o banco de teste: confira PGHOST/PGPORT/PGUSER\n' + r.stderr)
    def aplica(arq):
        return subprocess.run(['psql', '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-d', DB, '-f', str(arq)], capture_output=True, text=True, env=ENV)
    for arq in (SHIM, MIGRACAO):
        r = aplica(arq)
        ck(f'aplica {arq.name}', r.returncode == 0, r.stderr[:300])
    r = aplica(MIGRACAO)
    ck('a migração base pode rodar de novo (idempotente)', r.returncode == 0, r.stderr[:300])
    r = aplica(MIGRACAO2)
    ck(f'aplica {MIGRACAO2.name}', r.returncode == 0, r.stderr[:300])
    r = aplica(MIGRACAO2)
    ck('a migração do perfil pode rodar de novo (idempotente)', r.returncode == 0, r.stderr[:300])
    r = aplica(MIGRACAO3)
    ck(f'aplica {MIGRACAO3.name}', r.returncode == 0, r.stderr[:300])
    r = aplica(MIGRACAO3)
    ck('a migração das paradas pode rodar de novo (idempotente)', r.returncode == 0, r.stderr[:300])
    r = aplica(MIGRACAO4)
    ck(f'aplica {MIGRACAO4.name}', r.returncode == 0, r.stderr[:300])
    r = aplica(MIGRACAO4)
    ck('a migração de excluir conta pode rodar de novo (idempotente)', r.returncode == 0, r.stderr[:300])
    r = aplica(MIGRACAO5)
    ck(f'aplica {MIGRACAO5.name}', r.returncode == 0, r.stderr[:300])
    r = aplica(MIGRACAO5)
    ck('a migração do login recente pode rodar de novo (idempotente)', r.returncode == 0, r.stderr[:300])

    # ------------------------------------------------ cadastro -> perfil
    adm(f"insert into auth.users (id,email,raw_user_meta_data) values ('{A}','ana@teste.com','{{\"name\":\"Ana Souza\"}}'), ('{B}','bia@teste.com','{{\"name\":\"Bia Lima\"}}');", DB)
    ck('cadastro cria o perfil com o nome informado', adm(f"select name from public.profiles where id='{A}'", DB)[1] == ['Ana Souza'])
    casos = [('{"name":""}', 'x1@t.com', 'x1'), ('{"name":"a"}', 'maria@t.com', 'maria'), ('{}', 'q@t.com', 'Usuário'),
             ('{"name":"  Zé\\u0007\\u0001Pedro  "}', 'z@t.com', 'ZéPedro'), ('{"name":"' + 'n' * 200 + '"}', 'l@t.com', 'n' * 80)]
    for meta, mail, esperado in casos:
        u = str(uuid.uuid4())
        adm(f"insert into auth.users (id,email,raw_user_meta_data) values ('{u}','{mail}','{meta}'::jsonb)", DB)
        got = adm(f"select name from public.profiles where id='{u}'", DB)[1]
        ck(f'nome sanitizado: {mail} -> {esperado[:12]}', got == [esperado], str(got))
        adm(f"delete from auth.users where id='{u}'", DB)

    # ------------------------------------------------ profiles
    ck('A lê só o próprio perfil', como(A, 'select name from public.profiles')[1] == ['Ana Souza'])
    ck('B lê só o próprio perfil', como(B, 'select name from public.profiles')[1] == ['Bia Lima'])
    ck('A não lê o perfil de B pelo id', como(A, f"select name from public.profiles where id='{B}'")[1] == [])
    ck('anônimo não lê perfis', negado(anonimo('select name from public.profiles')))
    ck('A atualiza o próprio nome', como(A, "update public.profiles set name='Ana Maria' where id=(select auth.uid()); select name from public.profiles")[1][-1:] == ['Ana Maria'])
    ck('A não atualiza o perfil de B', como(A, f"update public.profiles set name='Hackeada' where id='{B}' returning id")[1] == [] and adm(f"select name from public.profiles where id='{B}'", DB)[1] == ['Bia Lima'])
    ck('A não troca o próprio id', como(A, f"update public.profiles set id='{B}' where id='{A}'")[0] == '42501')
    ck('A não altera created_at', como(A, "update public.profiles set created_at = now() - interval '9 years'")[0] == '42501')
    ck('A não cria perfil à mão', como(A, f"insert into public.profiles (id,name) values ('{uuid.uuid4()}','Fantasma')")[0] == '42501')
    ck('A não apaga perfil', como(A, 'delete from public.profiles')[0] == '42501')
    ck('nome de 1 letra é recusado', como(A, "update public.profiles set name='x'")[0] == '23514')
    ck('telefone e endereço não existem mais no perfil', adm("select count(*) from information_schema.columns where table_schema='public' and table_name='profiles' and column_name in ('phone','address')", DB)[1] == ['0'])
    ck('gravar telefone é recusado (coluna inexistente)', como(A, "update public.profiles set phone='(81) 98888-7777'")[0] == '42703')
    ck('A troca o próprio nome', como(A, "update public.profiles set name='Ana S.' where id='" + A + "'")[0] is None)
    ck('A só pode editar nome e foto (privilégios de coluna)', adm("select string_agg(column_name, ',' order by column_name) from information_schema.column_privileges where table_schema='public' and table_name='profiles' and grantee='authenticated' and privilege_type='UPDATE'", DB)[1] == ['name,photo_path'])
    ck('foto só no caminho do próprio usuário', como(A, f"update public.profiles set photo_path='{B}/foto.jpg'")[0] == '23514')
    ck('foto no caminho certo é aceita', como(A, f"update public.profiles set photo_path='{A}/foto.jpg'")[0] is None)
    ck('updated_at muda ao atualizar', adm(f"select updated_at > created_at from public.profiles where id='{A}'", DB)[1] == ['t'])

    # ------------------------------------------------ favorites
    ck('A favorita a linha 201', como(A, f"insert into public.favorites (user_id,line_id) values ('{A}','201')")[0] is None)
    ck('favorito repetido é recusado', como(A, f"insert into public.favorites (user_id,line_id) values ('{A}','201')")[0] == '23505')
    ck('A não favorita em nome de B', como(A, f"insert into public.favorites (user_id,line_id) values ('{B}','201')")[0] == '42501')
    ck('A lista só os próprios favoritos', como(A, 'select line_id from public.favorites')[1] == ['201'])
    ck('B não vê os favoritos de A', como(B, 'select line_id from public.favorites')[1] == [])
    ck('B não apaga o favorito de A', como(B, f"delete from public.favorites where user_id='{A}' returning line_id")[1] == [] and adm('select count(*) from public.favorites', DB)[1] == ['1'])
    ck('linha com HTML é recusada', como(A, f"insert into public.favorites (user_id,line_id) values ('{A}','<script>')")[0] == '23514')
    ck('A não altera created_at do favorito (sem privilégio)', como(A, "update public.favorites set line_id='999'")[0] == '42501')
    ck('anônimo não lê nem grava favoritos', negado(anonimo('select * from public.favorites')) and negado(anonimo(f"insert into public.favorites (user_id,line_id) values ('{A}','1')")))
    adm(f"insert into public.favorites (user_id,line_id) select '{B}', 'L' || g from generate_series(1,400) g", DB)
    ck('limite de 400 favoritos por usuário', como(B, f"insert into public.favorites (user_id,line_id) values ('{B}','EXTRA')")[0] == '54000')
    ck('A apaga o próprio favorito', como(A, "delete from public.favorites where line_id='201' returning line_id")[1] == ['201'])
    ck('código de linha com 13 caracteres (METRO_CENTRO1) é aceito', como(A, f"insert into public.favorites (user_id,line_id) values ('{A}','METRO_CENTRO1')")[0] is None)
    ck('código com mais de 20 caracteres é recusado', como(A, f"insert into public.favorites (user_id,line_id) values ('{A}','{'X' * 21}')")[0] == '23514')

    # ------------------------------------------------ favorite_stops
    ck('A favorita a parada 010001', como(A, f"insert into public.favorite_stops (user_id,stop_id) values ('{A}','010001')")[0] is None)
    ck('parada repetida é recusada', como(A, f"insert into public.favorite_stops (user_id,stop_id) values ('{A}','010001')")[0] == '23505')
    ck('A não favorita parada em nome de B', como(A, f"insert into public.favorite_stops (user_id,stop_id) values ('{B}','010001')")[0] == '42501')
    ck('A lista só as próprias paradas', como(A, 'select stop_id from public.favorite_stops')[1] == ['010001'])
    ck('B não vê as paradas de A', como(B, 'select stop_id from public.favorite_stops')[1] == [])
    ck('B não apaga a parada de A', como(B, f"delete from public.favorite_stops where user_id='{A}' returning stop_id")[1] == [] and adm('select count(*) from public.favorite_stops', DB)[1] == ['1'])
    ck('parada com HTML é recusada', como(A, f"insert into public.favorite_stops (user_id,stop_id) values ('{A}','<img>')")[0] == '23514')
    ck('A não edita a parada favoritada (sem privilégio)', como(A, "update public.favorite_stops set stop_id='999'")[0] == '42501')
    ck('anônimo não lê nem grava paradas favoritas', negado(anonimo('select * from public.favorite_stops')) and negado(anonimo(f"insert into public.favorite_stops (user_id,stop_id) values ('{A}','1')")))
    adm(f"insert into public.favorite_stops (user_id,stop_id) select '{B}', 'P' || g from generate_series(1,500) g", DB)
    ck('limite de 500 paradas favoritas por usuário', como(B, f"insert into public.favorite_stops (user_id,stop_id) values ('{B}','EXTRA')")[0] == '54000')
    ck('A apaga a própria parada favorita', como(A, "delete from public.favorite_stops where stop_id='010001' returning stop_id")[1] == ['010001'])
    ck('upsert que ignora repetidas (usado na sincronização)', como(A, f"insert into public.favorite_stops (user_id,stop_id) values ('{A}','010002'),('{A}','010003') on conflict do nothing")[0] is None and como(A, f"insert into public.favorite_stops (user_id,stop_id) values ('{A}','010002') on conflict do nothing")[0] is None)

    # ------------------------------------------------ rides
    ck('A embarca (função): linha e postura gravadas', como(A, "select line_id, posture from public.board_ride('201','seated')")[1] == ['201|seated'])
    ck('A vê a própria viagem', como(A, 'select line_id from public.rides')[1] == ['201'])
    ck('B não vê a viagem de A', como(B, 'select line_id from public.rides')[1] == [])
    ck('anônimo não embarca nem lê', negado(anonimo("select * from public.board_ride('201','seated')")) and negado(anonimo('select * from public.rides')))
    ck('insert direto em rides é negado', como(A, f"insert into public.rides (user_id,line_id,posture) values ('{A}','1','seated')")[0] == '42501')
    ck('update direto em rides é negado', como(A, "update public.rides set started_at = now() + interval '9 hours'")[0] == '42501')
    ck('postura inválida é recusada', como(A, "select * from public.board_ride('201','deitado')")[0] == '23514')
    ck('linha inválida é recusada', como(A, "select * from public.board_ride('<img>','seated')")[0] == '23514')
    ck('viagem em linha de 13 caracteres (METRO_CENTRO1) é aceita', como(A, "select line_id from public.board_ride('METRO_CENTRO1','standing')")[1] == ['METRO_CENTRO1'])
    ck('troca de postura', como(A, "select posture from public.change_ride_posture('standing')")[1] == ['standing'])
    ck('hora de início é a do servidor', adm(f"select abs(extract(epoch from now() - started_at)) < 60 from public.rides where user_id='{A}'", DB)[1] == ['t'])
    adm(f"update public.rides set started_at = now() - interval '4 hours' where user_id='{A}'", DB)
    ck('viagem de 4 h atrás não aparece (vale 3 h)', como(A, 'select count(*) from public.rides')[1] == ['0'])
    ck('trocar postura de viagem vencida dá erro', como(A, "select * from public.change_ride_posture('seated')")[0] == 'P0002')
    ck('embarcar de novo substitui a viagem vencida', como(A, "select line_id from public.board_ride('412','standing')")[1] == ['412'] and como(A, 'select line_id from public.rides')[1] == ['412'])
    ck('B não apaga a viagem de A', como(B, f"delete from public.rides where user_id='{A}' returning 1")[1] == [] and adm('select count(*) from public.rides', DB)[1] == ['1'])
    ck('A desembarca (apaga a própria viagem)', como(A, 'delete from public.rides returning line_id')[1] == ['412'])

    # ------------------------------------------------ fotos (storage)
    ck('bucket avatars é privado, 500 KB, só JPEG', adm("select not public and file_size_limit = 512000 and allowed_mime_types = array['image/jpeg'] from storage.buckets where id='avatars'", DB)[1] == ['t'])
    ck('A grava a própria foto', como(A, f"insert into storage.objects (bucket_id,name) values ('avatars','{A}/foto.jpg')")[0] is None)
    ck('A não grava na pasta de B', como(A, f"insert into storage.objects (bucket_id,name) values ('avatars','{B}/foto.jpg')")[0] == '42501')
    ck('A não grava outro nome na própria pasta', como(A, f"insert into storage.objects (bucket_id,name) values ('avatars','{A}/outra.jpg')")[0] == '42501')
    adm(f"insert into storage.objects (bucket_id,name) values ('avatars','{B}/foto.jpg')", DB)
    ck('A lê só a própria foto', como(A, 'select name from storage.objects')[1] == [f'{A}/foto.jpg'])
    ck('A não apaga a foto de B', como(A, f"delete from storage.objects where name='{B}/foto.jpg' returning 1")[1] == [] and adm("select count(*) from storage.objects where name like '%foto.jpg'", DB)[1] == ['2'])
    ck('anônimo não lê fotos', negado(anonimo('select name from storage.objects')))

    # ------------------------------------------------ auditoria geral (pega tabela ou função esquecida)
    sem_rls = adm("select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and not c.relrowsecurity", DB)[1]
    ck('toda tabela do schema public tem RLS ligada', sem_rls == [], str(sem_rls))
    anon_priv = adm("select table_name||'.'||privilege_type from information_schema.role_table_grants where table_schema='public' and grantee in ('anon','PUBLIC')", DB)[1]
    ck('anon e PUBLIC não têm privilégio em nenhuma tabela pública', anon_priv == [], str(anon_priv))
    fn_aberta = adm("select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('public', p.oid, 'execute'))", DB)[1]
    ck('nenhuma função pública executável por anon/PUBLIC', fn_aberta == [], str(fn_aberta))
    fn_auth = sorted(adm("select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and has_function_privilege('authenticated', p.oid, 'execute')", DB)[1])
    ck('authenticated executa só board_ride, change_ride_posture e delete_my_account', fn_auth == ['board_ride', 'change_ride_posture', 'delete_my_account'], str(fn_auth))
    definer = adm("select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prosecdef and not coalesce(p.proconfig::text,'') like '%search_path=%'", DB)[1]
    ck('toda função security definer fixa o search_path', definer == [], str(definer))

    # ------------------------------------------------ exclusão de conta (delete_my_account)
    C = str(uuid.uuid4())
    adm(f"insert into auth.users (id,email,raw_user_meta_data) values ('{C}','c@teste.com','{{\"name\":\"Cris\"}}')", DB)
    adm(f"insert into public.favorites (user_id,line_id) values ('{C}','201'); insert into public.favorite_stops (user_id,stop_id) values ('{C}','010001')", DB)
    antes_b = adm(f"select (select count(*) from public.profiles where id='{B}') || '/' || (select count(*) from public.favorites where user_id='{B}')", DB)[1]
    ck('anônimo não executa delete_my_account', negado(anonimo('select public.delete_my_account()')))
    ck('sem usuário (auth.uid nulo) delete_my_account recusa', psql('select public.delete_my_account()', DB, 'authenticated', '')[0] in ('28000', None) and adm(f"select count(*) from auth.users where id='{C}'", DB)[1] == ['1'])
    existe = lambda: adm(f"select count(*) from auth.users where id='{C}'", DB)[1] == ['1']
    ck('sem registro de login no token, não exclui', como(C, 'select public.delete_my_account()')[0] == '28000' and existe())
    ck('senha digitada há 6 minutos não vale', excluir(C, ('password', 360))[0] == '28000' and existe())
    ck('só renovar o token não vale', excluir(C, ('password', 3600), ('token_refresh', 5))[0] == '28000' and existe())
    ck('outro método recente (link por e-mail) não vale', excluir(C, ('otp', 5))[0] == '28000' and existe())
    ck('amr em formato inesperado não vale', psql('select public.delete_my_account()', DB, 'authenticated', C, {'amr': ['password']})[0] == '28000' and existe())
    ck('C exclui a própria conta com a senha recém-digitada', excluir(C, ('password', 30))[0] is None)
    ck('a conta de C sumiu com perfil, favoritos e paradas (cascade)', adm(f"select (select count(*) from auth.users where id='{C}') + (select count(*) from public.profiles where id='{C}') + (select count(*) from public.favorites where user_id='{C}') + (select count(*) from public.favorite_stops where user_id='{C}')", DB)[1] == ['0'])
    ck('a conta de B continua intacta', adm(f"select (select count(*) from public.profiles where id='{B}') || '/' || (select count(*) from public.favorites where user_id='{B}')", DB)[1] == antes_b)
    ck('não existe jeito de apagar a conta de outra pessoa (a função não recebe id)', adm("select pronargs from pg_proc where proname='delete_my_account'", DB)[1] == ['0'])
    ck('o app não consegue apagar direto em auth.users', como(B, f"delete from auth.users where id='{B}'")[0] == '42501' and adm(f"select count(*) from auth.users where id='{B}'", DB)[1] == ['1'])

    adm(f"delete from auth.users where id='{A}'", DB)
    ck('excluir a conta apaga perfil, favoritos e viagem (cascade)', adm(f"select (select count(*) from public.profiles where id='{A}') + (select count(*) from public.favorites where user_id='{A}') + (select count(*) from public.rides where user_id='{A}') + (select count(*) from public.favorite_stops where user_id='{A}')", DB)[1] == ['0'])

    subprocess.run(['psql', '-X', '-q', '-d', 'postgres', '-c', f'drop database if exists {DB}'], capture_output=True, env=ENV)
    print(f'\nTOTAL {sum(resultados)} / {len(resultados)}')
    sys.exit(0 if all(resultados) else 1)


if __name__ == '__main__':
    main()
