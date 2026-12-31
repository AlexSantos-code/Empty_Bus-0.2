# Threat model: Empty-Bus
<!-- threat-model-format: 1 -->

> RASCUNHO escrito por um agente a partir do código (v0.2.36) e atualizado na v0.2.47. Ainda não foi lido pelo dono do projeto.
> Entradas marcadas `(assumed)` são suposições a corrigir.

## System
- Aplicativo web estático (Vite + React, sem servidor próprio), publicado no Vercel; o navegador fala direto com um projeto Supabase (Auth, Postgres com RLS, Storage) e com serviços públicos do OpenStreetMap (Nominatim, roteamento a pé, tiles).
- Dados de linhas e paradas são JSON do GTFS do Grande Recife, empacotados no build (`src/data/gtfs/`). A lotação é simulada; não há relato de lotação no servidor (o reporte vira um link `mailto:`).
- Operado por uma pessoa (projeto independente). Hoje só existe o projeto Supabase de desenvolvimento; abertura ao público é futura `(assumed)`.
- Não vão para produção: `tests/`, `supabase/tests/`, `scripts/` (geradores de dados rodados localmente), `dist/`.

## Principals
- P1 Visitante anônimo: qualquer pessoa na internet. Controla: tudo o que chega ao Vercel e ao endpoint público do Supabase (cadastro, login, recuperação de senha), a URL e o hash da página. Confiável para: nada.
- P2 Usuário autenticado: dono de uma conta comum. Controla: nome, foto (JPEG), linhas e paradas favoritas, viagem atual, e chamadas diretas à API do Supabase com o próprio token (não só pela interface). Confiável para: ler e alterar apenas os próprios dados.
- P3 Outro usuário autenticado: tratado como adversário de P2 (isolamento entre contas).
- P4 Serviços externos (Nominatim, routing.openstreetmap.de, Overpass no script): devolvem texto e coordenadas que o app exibe. Confiáveis para: dados, nunca para código ou HTML.
- P5 Dono do projeto: define variáveis de ambiente, migrações SQL, arquivos GTFS gerados e `paradas_nomes.json`. Confiável para: tudo.

## Assets
- A1 Conta e sessão: e-mail, senha (só no Supabase), token de sessão no `localStorage`/`sessionStorage`.
- A2 Dados pessoais da conta (LGPD): nome, e-mail, foto, favoritos, viagem atual. Vazamento entre contas ou perda é o dano principal.
- A3 Disponibilidade da conta: exclusão indevida (irreversível, `delete_my_account`).
- A4 Integridade do app publicado: nenhum script de terceiro pode rodar na origem (protege A1).
- A5 Reputação do serviço público OSM: uso dentro da política (1 pedido por segundo, sem autocompletar).

## Wanted
- W1 Um usuário lê, altera ou apaga dados de outra conta (perfil, favoritos, viagem, foto) por RLS, RPC ou Storage. Where: S2, S3. Why: único dado pessoal do sistema.
- W2 Execução de script na origem do app (XSS, injeção em popup/HTML do Leaflet, CSP contornada). Where: S1, S4, S5. Why: leva ao roubo da sessão.
- W3 Exclusão ou alteração de conta sem o dono (RPC `delete_my_account` com token roubado, redirecionamento de e-mail de confirmação/recuperação). Where: S2. Why: dano irreversível.
- W4 Segredo ou chave privilegiada (`service_role`, senha do banco) no repositório ou no bundle. Where: S6. Why: contorna toda a RLS.
- W5 Link ou redirecionamento controlado por dados externos (`route_url` do GTFS, resultados do Nominatim) que leve a destino fora do esperado. Where: S4, S5.

## Not wanted
- N1 (nenhuma regra declarada pelo dono ainda). Reason: primeira versão; o dono deve listar aqui o que já considerou risco aceito. Source: —

## Validation
- V1 Um achado nomeia o principal, a requisição ou ação, o caminho no código até a operação e a defesa que falha.
- V2 Falhas de RLS/RPC/Storage: mostrar a política ou função em `supabase/migrations/*.sql` e a chamada que passa; conferir com `supabase/tests/run_rls_tests.py` (Postgres local).
- V3 Falhas de CSP/XSS: mostrar a entrada controlada, o ponto em que vira HTML ou atributo e por que `script-src 'self'` não impede.
- V4 Negação de serviço só conta se um visitante não autenticado causa com um pedido. Limites de taxa do Supabase são do provedor `(assumed)`.
- V5 Comandos do projeto: `npm test` (unidade), `npm run build` (com `VITE_SUPABASE_URL` e `VITE_SUPABASE_KEY` de teste).

## Surfaces
### S1 Cabeçalhos e CSP do site
- paths: `vercel.json`, `index.html`, `vite.config.js`, `public/**` (tema.js e favicons)
- reached by: P1, P2
- input: qualquer conteúdo que o navegador carregue na origem do app.
- invariants:
  - I1 `script-src 'self'` sem `unsafe-inline` nem `unsafe-eval`; `object-src 'none'`; `frame-ancestors 'none'`; `base-uri 'self'`. Enforced: `vercel.json` header `Content-Security-Policy`.
  - I2 `connect-src` só libera o próprio site, Nominatim, `routing.openstreetmap.de` e `*.supabase.co`. Enforced: `vercel.json`.
  - I3 O script de tema é arquivo próprio, sem JS inline. Enforced: `public/tema.js`, `index.html`.
- sinks: carregamento de script, conexões de rede do navegador.

### S2 Contas e sessão (Supabase Auth)
- paths: `src/lib/auth.js`, `src/lib/supabase.js`, `src/lib/AuthContext.jsx`, `src/screens/Login.jsx`, `src/screens/ResetPassword.jsx`
- reached by: P1, P2
- input: e-mail, senha, nome, "manter conectado", parâmetros `?code=` do link de e-mail.
- invariants:
  - I4 O cliente só é criado para `https://<projeto>.supabase.co`, fluxo PKCE, sem tokens na URL. Enforced: `src/lib/supabase.js` `validUrl`, `createClient`.
  - I5 Só a chave publishable/anon vai ao bundle; a `service_role` nunca. Enforced: `.env.example`, uso de `import.meta.env.VITE_*` apenas.
  - I6 O redirecionamento dos e-mails é a origem do próprio site. Enforced: `src/lib/auth.js` `redirectTo`.
  - I7 Sair apaga a sessão e verificadores PKCE nos dois armazenamentos. Enforced: `src/lib/supabase.js` `clearAuthLeftovers`.
- sinks: `signUp`, `signInWithPassword`, `resetPasswordForEmail`, `deleteAccount`.

### S3 Banco e Storage (RLS e funções)
- paths: `supabase/migrations/*.sql`, `src/lib/cloud.js`, `src/lib/favSync.js`
- reached by: P2, P3 (também por chamadas diretas à API REST)
- input: `line_id`, `stop_id`, `posture`, `name`, `photo_path`, arquivo JPEG de até 500 KB.
- invariants:
  - I8 Toda tabela de `public` tem RLS ligada e política `auth.uid() = user_id` (ou `id`); `anon` não tem nenhum privilégio. Enforced: migrações `20261224120000_base.sql`, `20261224230000_paradas_favoritas.sql`.
  - I9 `profiles` só permite atualizar `name` e `photo_path`, e `photo_path` só pode ser `<uid>/foto.jpg`. Enforced: `20261224180000_perfil_so_nome.sql`.
  - I10 `rides` só é gravada por `board_ride`/`change_ride_posture`, que usam `auth.uid()` e `search_path = ''`. Enforced: `20261224120000_base.sql`.
  - I11 O bucket `avatars` é privado, JPEG, 500 KB, e cada usuário só acessa o objeto `<uid>/foto.jpg`. Enforced: políticas `avatars_*_own`.
  - I12 Favoritos e paradas favoritas têm formato validado e limite por usuário (400 e 500). Enforced: checks e triggers `limit_favorites`, `limit_favorite_stops`.
  - I22 `delete_my_account` só vale com login por senha nos últimos 5 minutos (`amr` do token). Enforced: `20261230100000_excluir_conta_login_recente.sql` (precisa estar aplicada no projeto).
- sinks: INSERT/UPDATE/DELETE em `public.*`, RPC `delete_my_account` (apaga `auth.users`), upload ao Storage.

### S4 Interface e dados externos exibidos
- paths: `src/screens/**`, `src/components/**`, `src/lib/officialUrl.js`, `src/lib/geocode.js`, `src/lib/geo.js`, `src/lib/walkroute.js`, `src/lib/planner.js`, `src/lib/shape.js`
- reached by: P1, P2, P4
- input: hash da URL (`#mapa?q=`, `#linha?linha=`), texto digitado, nomes de linha/parada do GTFS, respostas do Nominatim e do roteador.
- invariants:
  - I13 Nada é inserido com `innerHTML`/`dangerouslySetInnerHTML`; o React escapa e os popups do Leaflet usam `textContent`; o único HTML fixo passado ao Leaflet são os ícones e o crédito do mapa (sem dado externo). Enforced: `src/screens/MapScreen.jsx` `el`, `src/lib/geo.js` `OSM_ATTRIBUTION`.
  - I14 Links externos vindos do GTFS só abrem em `https://virtual.granderecife.pe.gov.br`, com `rel="noopener noreferrer"`. Enforced: `src/lib/officialUrl.js` `officialGranderecifeUrl`.
  - I15 Respostas de Nominatim e do roteador são validadas (números finitos, tamanhos cortados) antes do uso. Enforced: `src/lib/geocode.js` `parseGeoResults`.
  - I16 Busca de endereço só ao apertar Enter, com intervalo mínimo de 1,1 s (um só para mapa e planejador) e cache. Enforced: `src/lib/geocode.js`.
- sinks: DOM, `window.location`, pedidos a serviços do OSM.

### S5 Foto de perfil e reporte
- paths: `src/screens/Profile.jsx`, `src/screens/Report.jsx`, `src/lib/profile.js`
- reached by: P2
- input: arquivo de imagem escolhido; texto do relato.
- invariants:
  - I17 Só JPEG, PNG ou WebP de até 15 MB (`src/lib/photo.js`); a foto é redesenhada em canvas 256×256 e reenviada como JPEG antes do upload. Enforced: `src/screens/Profile.jsx` `onFile`.
  - I18 O relato vira `mailto:` com `encodeURIComponent`; nada é enviado a servidor. Enforced: `src/screens/Report.jsx`.
- sinks: Storage `avatars`, aplicativo de e-mail do usuário.

### S6 Build, dados gerados e entrega
- paths: `package.json`, `package-lock.json`, `scripts/**`, `.gitignore`, `.env.example`, `src/data/gtfs/**`
- reached by: P5
- input: feed GTFS, respostas do Overpass, dependências npm.
- invariants:
  - I19 `.env.local` e `.env*.local` ficam fora do Git. Enforced: `.gitignore`.
  - I20 O gerador GTFS só aceita `route_url` HTTPS do host oficial. Enforced: `scripts/reduzir_gtfs.py`.
  - I21 O script de nomes usa só biblioteca padrão e grava apenas texto em JSON; o app valida cada entrada antes de usar. Enforced: `scripts/nomear_paradas.py`, `src/lib/paradasNomes.js` `applyStopNames`.
- sinks: bundle publicado no Vercel.

## Global invariants
- G1 O app não guarda dado pessoal fora do Supabase e do navegador do próprio usuário. O texto de uma busca de endereço vai ao Nominatim e as coordenadas de um trecho a pé vão ao serviço de rotas (está na Política de Privacidade). Enforced: `src/lib/cloud.js`, `src/screens/Privacy.jsx`.
- G2 Toda leitura/escrita de dados da conta passa por RLS; o cliente nunca é a única barreira. Enforced: `supabase/migrations/*.sql`.
- G3 O app abre sem backend configurado (login indisponível) sem expor erro. Enforced: `src/lib/supabase.js` `BACKEND_OK`.
