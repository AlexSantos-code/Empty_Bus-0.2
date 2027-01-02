# Empty-Bus

Protótipo web/mobile (largura máxima de 430 px) para acompanhar linhas de ônibus, ver a lotação (simulada) e reportar a ocupação do veículo. Interface em português (BR), centrada no Recife-PE.

> Status: protótipo/demonstração. Linhas, paradas, itinerários e trajetos são **reais** (GTFS do Grande Recife); a lotação é **simulada** e a espera é **estimada** pelos horários do feed. Contas, favoritos, viagem atual e foto ficam no Supabase, com cópia no navegador. Veja [`error.md`](error.md) para os problemas identificados e o andamento das correções.
>
> **Versão atual: v0.2.51** · veja o [histórico de versões](#histórico-de-versões).
>
> Feito com **Vite + React (JavaScript)**, sem servidor próprio: o navegador fala direto com o Supabase e com os serviços do OpenStreetMap.

## Funcionalidades

- **Conta (Supabase):** cadastro com confirmação de e-mail, login, "Esqueci minha senha" e opção "Manter conectado". As senhas ficam só no servidor.
- **Privacidade (LGPD):** Política de Privacidade (`#privacidade`, aberta também sem login), **Exportar meus dados** (arquivo JSON) e **Excluir minha conta** (pede a senha; apaga conta, perfil, foto, favoritos e viagem). Ao sair, as cópias locais dos dados saem do aparelho.
- **Dados na conta:** linhas favoritas, paradas favoritas, viagem atual e foto de perfil são salvos na conta e aparecem em qualquer aparelho. Se a conexão cair com o app aberto, ele continua mostrando a última cópia e avisa que não consegue salvar. **Abrir o app sem internet ainda não funciona** (`error.md` A-12).
- **Início:** saudação por horário, busca e os próximos ônibus com espera estimada e lotação (Vazio / Moderado / Cheio).
- **Linhas de ônibus:** as 400 linhas reais do Grande Recife (lista de 40 em 40 com "Mostrar mais"), busca por número, nome, destino ou parada, filtros (Todas / Saem em breve / Favoritos) e favoritar linhas.
- **Detalhe da linha:** ocupação (pessoas a bordo e faixas Vazio/Moderado/Cheio), **reportar lotação** num fluxo só (veja abaixo), itinerário real (Ida/Volta, com as paradas sem nome agrupadas), **horários reais** (primeira e última saída por tipo de dia e sentido, com horário especial de feriado quando o feed informa), aviso de horários desatualizados, link para o site oficial e atalho para o mapa.
- **Mapa** (Leaflet + OpenStreetMap): terminais e paradas com nome (as sem nome aparecem como pontos ao dar zoom), trajeto da linha buscada no mapa, popup, paradas favoritas, geolocalização, camada ruas/satélite e busca por parada, linha **ou endereço** (endereços via Nominatim/OpenStreetMap, só na região do Grande Recife; o texto digitado é enviado a esse serviço de terceiros apenas ao apertar Enter, sem achar parada/linha antes).
- **Nomes de parada por rua e sentido (opcional):** o script `scripts/nomear_paradas.py` gera `src/data/gtfs/paradas_nomes.json` e o app passa a mostrar, em todas as telas, nomes como "Av. Conselheiro Aguiar, sentido Norte (nº 4)". O nome original do GTFS continua nos dados, só não aparece. Veja [Nomes de parada](#nomes-de-parada).
- **Planeje sua viagem** (`#planejar`, atalho na Início): escolha a partida e a chegada (parada/terminal pela busca local, ou endereço via Nominatim ao apertar Enter) e quando (sair agora, sair às ou chegar até, em qualquer dos próximos 7 dias). O app calcula até 6 opções: só a pé, 1 linha ou 2 linhas (1 baldeação) de ônibus e/ou metrô, sempre com o trecho a pé até a parada e do desembarque ao destino. Linhas que servem as mesmas paradas viram uma opção só ("Também servem esse trecho"). A opção aberta mostra o passo a passo e o mapa; o trecho a pé é traçado pelas ruas com o serviço público de rotas do OpenStreetMap (`routing.openstreetmap.de`, só as 2 coordenadas de cada trecho), e, se ele falhar, fica a estimativa em linha reta (avisada na tela). **Tempos são estimativas**: o feed só traz primeira/última saída e nº de viagens, sem horário por parada nem tempo real. Veja `src/lib/planner.js`.
- **Configurações e Perfil:** modo escuro, localização, nome e foto (as linhas e as paradas favoritas têm atalhos no Perfil).
- **Modo escuro** em todas as telas (login, início, linhas, linha, mapa, configurações e perfil), lembrado entre visitas e aplicado antes da primeira pintura, sem piscar.
- **Créditos** (Configurações > Dados e créditos): Grande Recife Consórcio de Transporte Metropolitano (feed e versão) e OpenStreetMap, com links.
- **Links oficiais protegidos:** o gerador GTFS e o app aceitam links externos somente em HTTPS para `virtual.granderecife.pe.gov.br`; entradas fora da regra são descartadas e o botão não é exibido.
- **Reportar problema** (Configurações > Suporte): formulário que abre o aplicativo de e-mail com a mensagem pronta (veja [Reportar problema](#reportar-problema)).
- **Layout responsivo:** celular, tablet e desktop (veja [Layout responsivo](#layout-responsivo)).
- **Acessibilidade:** contorno de foco do teclado visível em fundos claros e escuros; atribuição do OpenStreetMap sempre visível no mapa.

## Estrutura

```
empty-bus/
├── index.html            # página única do Vite (div#root, ícone, theme-color e sprite de ícones)
├── package.json          # dependências, scripts e a VERSÃO do app ("version")
├── vite.config.js        # Vite + React; injeta a versão do package.json
├── vercel.json           # Vercel: framework Vite, build, saída `dist` e cabeçalhos de segurança (CSP etc.)
├── public/               # tema.js (tema antes da primeira pintura, por causa da CSP), favicon.svg e favicon.ico
├── src/
│   ├── main.jsx          # ponto de entrada (CSS, Font Awesome, Leaflet)
│   ├── App.jsx           # rotas, proteção de telas privadas, tema, foco e título da página
│   ├── styles/style.css  # estilos
│   ├── data/             # stops.js (centro do mapa) e gtfs/ (JSON gerados do feed: linhas, paradas, trajetos, resumo)
│   ├── lib/
│   │   ├── supabase.js       # cliente Supabase (URL e chave pública vindas de variáveis do Vite; sessão em local/sessionStorage)
│   │   ├── auth.js           # cadastro, login, recuperação de senha, sessão (Supabase Auth) e cópias locais por usuário
│   │   ├── AuthContext.jsx   # usuário logado para a interface
│   │   ├── cloud.js          # dados da conta: favoritos, viagem, foto (devolve {ok, data|error}, nunca lança erro)
│   │   ├── favSync.js        # sincroniza favoritos entre o navegador e a conta; fila de gravações
│   │   ├── profile.js        # cópia local da foto de perfil
│   │   ├── DataContext.jsx   # linhas: favoritos, viagem atual, espera, buscas e filtro
│   │   ├── ToastContext.jsx  # avisos curtos
│   │   ├── router.js         # roteador por hash (useRoute)
│   │   ├── store.js          # localStorage seguro e tema
│   │   ├── gtfs.js           # carrega os JSON do GTFS sob demanda (useGtfs)
│   │   ├── lines.js          # monta as linhas (cores, nomes de paradas)
│   │   ├── paradasNomes.js   # aplica os nomes de parada por rua e sentido
│   │   ├── occupancy.js      # faixas de lotação e viagem do usuário
│   │   ├── hash.js           # hash estável (números simulados)
│   │   ├── schedule.js       # horários (fuso de Recife, feriados, validação) e espera estimada
│   │   ├── planner.js        # cálculo das rotas do "Planeje sua viagem"
│   │   ├── shape.js          # decodifica e recorta o traçado das linhas
│   │   ├── walkroute.js      # trecho a pé pelas ruas (routing.openstreetmap.de)
│   │   ├── geocode.js        # busca de endereços (Nominatim), usada pelo mapa e pelo planejador
│   │   ├── tiles.js          # provedores do mapa e do satélite (configuráveis)
│   │   ├── photo.js          # formatos e tamanho aceitos na foto
│   │   ├── lineLabel.js      # nomes legíveis de metrô e VLT
│   │   ├── geo.js            # distância entre pontos e crédito do OpenStreetMap
│   │   ├── officialUrl.js    # valida links externos do domínio oficial do Grande Recife
│   │   ├── text.js           # normalize (busca sem acento/maiúscula)
│   │   ├── recife.js         # data, hora e saudação no fuso do Recife
│   │   └── version.js        # APP_VERSION (vem do package.json)
│   ├── components/       # BusItem, Icon, LoadState, ErrorBoundary, Fields (campos de formulário)
│   └── screens/          # Login, ResetPassword, Privacy, Main (início e linhas), Bus, MapScreen, Planner, Config, Profile, Report
├── scripts/reduzir_gtfs.py   # reduz o feed GTFS e valida route_url antes de gerar os JSON
├── scripts/nomear_paradas.py # gera src/data/gtfs/paradas_nomes.json (veja "Nomes de parada")
├── tests/                # testes de unidade (Node: links, nomes, planejador, traçado, busca; Python: scripts)
├── supabase/             # banco: migrations/ (aplicadas à mão no SQL Editor), tests/ (101 testes de banco) e README próprio
├── .env.example          # nomes das variáveis do Supabase (copie para .env.local)
├── THREAT-MODEL.md       # rascunho do modelo de ameaças
├── error.md              # erros e problemas encontrados na revisão
└── README.md
```

## Rotas (hash)

As URLs são as mesmas da v0.2 (o roteador por hash está em `src/lib/router.js`).

| Rota | Tela |
|------|------|
| `#login` | Entrar / Cadastrar |
| `#inicio` | Próximas saídas |
| `#linhas` (`?filtro=fav`) | Linhas de ônibus |
| `#linha?linha=201` | Detalhe da linha e reportar lotação |
| `#mapa` (`?q=`, `?linha=`, `?parada=`, `?painel=favoritas`) | Mapa |
| `#planejar` | Planeje sua viagem (rotas entre dois pontos) |
| `#config` | Configurações |
| `#perfil` | Perfil |
| `#reportar` | Reportar problema (abre um e-mail pronto) |

Sem sessão só existe `#login`; com sessão, qualquer rota desconhecida vai para `#inicio`. Só a tela aberta fica montada (o mapa é criado ao entrar e destruído ao sair); as buscas e o filtro de linhas ficam guardados enquanto a conta está logada.

## Reportar problema

Em **Configurações > Suporte > Reportar um problema** o usuário escolhe o tipo (erro, dado incorreto, sugestão ou outro), escreve a mensagem (de 10 a 1000 caracteres) e envia. O app não envia o relato a nenhum servidor: ele monta um link `mailto:` e abre o aplicativo de e-mail do usuário já endereçado a **etealexsantos@outlook.com**, com assunto `[Empty-Bus v<versão>] <tipo>`.

- Por padrão a mensagem inclui informações técnicas (versão do app, tela anterior, tamanho da tela, tema, navegador, data e nome/e-mail da conta). O usuário pode desmarcar essa opção e vê tudo no próprio e-mail antes de enviar. Senhas nunca entram no relato.
- Se o aplicativo de e-mail não abrir, ou a mensagem for grande demais para caber num link, **Copiar mensagem** copia o texto pronto para colar num e-mail.
- O endereço de destino fica em `src/screens/Report.jsx` (`REPORT_EMAIL`) e, por estar no código do site, é público. Para enviar sem abrir o e-mail do usuário seria preciso uma função no servidor.

## Reportar lotação (tela da linha)

Tudo na mesma tela, sem trocar de página:

1. **Entrei no ônibus** (botão).
2. **Sentado(a)** ou **Em pé**.
3. Aparece na hora um **aviso** (região `role="status"`, lido por leitores de tela) com a lotação atual da linha: status, pessoas a bordo (de 70), quantas sentadas e quantas em pé. Dali dá para mudar de lugar (sentado/em pé) ou tocar em **Desembarquei**.

O usuário soma 1 pessoa na linha em que está. Só existe uma viagem por vez: entrar em outra linha encerra a anterior, e uma viagem esquecida termina sozinha depois de 3 h. O status vem do total de pessoas a bordo: Vazio 0 a 15, Moderado 16 a 40, Cheio 41 a 70. Os números de pessoas a bordo de cada linha são simulados (fixos por linha, calculados a partir do número). A viagem do usuário é salva na conta (hora do servidor). Os relatos de todos os passageiros ainda não alimentam essa contagem (próxima etapa).

## Como publicar uma versão nova

1. Altere `"version"` em `package.json` e mantenha `package-lock.json` sincronizado (`npm install --package-lock-only`). A versão aparece em Configurações > Sobre o app e no assunto dos relatos.
2. Rode `npm test`, `python3 -m unittest discover -s tests -p 'test_*.py'` e `npm run build`. Se mexeu em `supabase/`, rode também `python3 supabase/tests/run_rls_tests.py` (veja `supabase/README.md`).
3. Acrescente a linha da versão no **Histórico de versões** abaixo, atualize o número em "Versão atual" no topo e marque o que foi corrigido no `error.md`.
4. Faça o commit e o push. O Vercel roda `npm run build` e publica a pasta `dist`; confirme que ficou em "Ready" antes de testar.

## Layout responsivo

O CSS é *mobile first*: o layout de celular (coluna de até 430 px) é a base e as regras `@media` ficam no final de `src/styles/style.css`.

| Largura | O que muda |
|---------|-----------|
| até 359 px | espaçamentos e fontes um pouco menores |
| a partir de 600 px (tablet) | fundo roxo ocupa a tela toda e o conteúdo fica numa coluna central; login centralizado; Configurações e Perfil viram uma folha central; busca e painel do mapa centralizados |
| a partir de 900 px (desktop) | Início em duas colunas (busca e atalhos à esquerda, ônibus à direita); lista de linhas em colunas; tela da Linha em duas colunas (ocupação e reporte à esquerda, itinerário à direita); no mapa, busca e painel viram cartões flutuantes à esquerda |
| a partir de 1200 px | coluna central um pouco mais larga |

Também há regras para celular deitado (altura até 500 px) no mapa.

## Modo escuro

O tema é guardado em `painel:tema` e aplicado em `<html data-tema="escuro">`. Um script curto no `<head>` do `index.html` aplica o tema salvo antes da primeira pintura; `src/screens/Config.jsx` cuida do interruptor. O tema vale só no aparelho (não vai para a conta) e a cor da barra do navegador (`theme-color`) acompanha. As cores do tema escuro ficam no bloco "MODO ESCURO" no final de `src/styles/style.css`. No mapa, só a camada de ruas é escurecida (classe `tiles-ruas`); o satélite não muda.

## Como executar

Precisa do [Node.js](https://nodejs.org/) 20.19 ou mais novo (ou 22.12+).

```bash
npm install        # uma vez
npm run dev        # servidor de desenvolvimento em http://localhost:5173
npm run build      # gera a pasta dist/ (é o que o Vercel publica)
npm run preview    # abre o resultado do build para conferir
```

**Contas (Supabase).** Crie `.env.local` a partir de `.env.example` com a URL e a chave *publishable/anon* do projeto Supabase de **desenvolvimento**. Sem essas duas variáveis o app abre, mas o login fica desativado com o aviso "O servidor de contas não está configurado neste ambiente". Nunca coloque a chave `service_role` no app nem no repositório.

Requer internet para o Google Fonts e os tiles do mapa (OpenStreetMap/Esri). Leaflet e Font Awesome agora vêm junto do build (npm), sem CDN.

### Publicando no Vercel

O arquivo `vercel.json` já indica o framework (Vite), o comando de build e a pasta de saída. Se o projeto no Vercel foi criado antes (como site estático), confira em **Settings > Build & Development Settings** que o *Framework Preset* é **Vite** (ou deixe os campos em "Override" vazios para valer o `vercel.json`). Cadastre em **Settings > Environment Variables** as variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_KEY` (valores públicos) e faça um novo deploy: elas entram no build. Produção usa o projeto de produção; previews, o de desenvolvimento. Os dados do `localStorage` são separados por endereço: cada URL (produção e cada preview) tem os próprios favoritos, viagem e tema; as **contas** ficam no Supabase e valem em qualquer endereço do mesmo projeto.

### Provedor do mapa

O padrão é `tile.openstreetmap.org` (ruas) e a Esri (satélite), sem chave. Para trocar, cadastre no Vercel `VITE_TILES_URL` e `VITE_TILES_ATTRIBUTION` (ou `VITE_SATELLITE_URL` e `VITE_SATELLITE_ATTRIBUTION`; `VITE_SATELLITE_URL=off` esconde o satélite) e **inclua o novo domínio em `img-src` no `vercel.json`**.

## Segurança (cabeçalhos HTTP)

O `vercel.json` envia, em todas as páginas: **Content-Security-Policy** (scripts só do próprio site, sem inline e sem `eval`; imagens só do próprio site, `data:`/`blob:`, tiles do OpenStreetMap e da Esri; `fetch` só ao próprio site, ao Nominatim, ao serviço de rotas a pé (`routing.openstreetmap.de`) e ao Supabase (`*.supabase.co`); sem `<object>`; `frame-ancestors 'none'`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (só geolocalização, e só do próprio site) e `Cross-Origin-Opener-Policy: same-origin`. O HTTPS e o HSTS já vêm do Vercel.

- A CSP mantém `style-src 'unsafe-inline'` porque React e Leaflet usam atributos `style`; scripts continuam sem inline.
- **Ao trocar de provedor de mapa, fonte ou serviço de busca, atualize a CSP no `vercel.json`**; senão o navegador bloqueia o novo domínio (aparece como erro "Refused to ..." no console).
- Os cabeçalhos só valem no Vercel (não no `npm run dev`). Para testar localmente, sirva `dist/` com os mesmos cabeçalhos.

## Dados salvos no navegador

| Chave | Conteúdo |
|-------|----------|
| `painel:supabase` | sessão do Supabase (tokens; `sessionStorage` ou, com "Manter conectado", `localStorage`). As contas e senhas ficam no servidor: o navegador não guarda mais hash de senha |
| `painel:supabase-*` | verificadores temporários dos links de e-mail (apagados ao sair) |
| `painel:perfil:<id>` | cópia da foto do usuário (a original fica na conta) |
| `painel:linhas-favoritas:<id>` | cópia das linhas favoritas (a original fica na conta) |
| `painel:favoritos:<id>` | cópia das paradas favoritas (a original fica na conta) |
| `painel:relatos:<id>` | cópia da viagem atual: linha, sentado(a)/em pé e horário (termina sozinha em 3 h) |
| `painel:*:sync:<id>` | marca de que os favoritos deste navegador já subiram para a conta |
| `painel:recuperacao` | marca de que há uma troca de senha em andamento |
| `painel:tema` / `painel:localizacao` | preferências de tema e localização (são do aparelho: valem para todas as contas deste navegador) |

Ao **sair da conta** todas essas cópias (as terminadas em `:<id>`) são apagadas do aparelho; ao abrir o app, cópias de outras contas também são apagadas. Tema e localização (preferências do aparelho) ficam.

As cópias servem para abrir rápido e funcionar sem rede; quando há conexão, a conta (servidor) prevalece. Favoritos que só existiam neste navegador (da v0.2.27) sobem para a conta uma única vez. Dados de contas locais antigas (versões até a v0.2.26) não são importados.

## Observações

- Contas e senhas ficam no Supabase e o acesso aos dados é limitado por usuário (RLS). O token da sessão fica no navegador; os limites conhecidos estão no `error.md` (3.2 e 3.8).
- A lotação não é real: os relatos dos passageiros ainda não são somados entre usuários.
- **Atualizar os dados do GTFS:** baixe o feed (Mobility Database, `mdb-3704`), extraia a pasta e rode `python3 scripts/reduzir_gtfs.py <pasta-do-gtfs> [--data AAAAMMDD]` (só biblioteca padrão do Python, ~10 s). Ele regrava `src/data/gtfs/*.json`. Feed atual: v2026.12.14, Grande Recife Consórcio de Transporte Metropolitano.
- A espera é uma **estimativa** para o **terminal de origem** (não para a parada do usuário): dentro do serviço usa o intervalo médio entre a primeira e a última saída (com fase fixa por linha); com intervalo maior que 30 min mostra "a cada ~N min"; fora do serviço, "Volta HH:MM" ou "Sem serviço hoje"; linha sem horário no feed, "Sem horário". Datas e horas usam sempre o fuso de Recife. Viagens depois da meia-noite (24:10) contam para o dia anterior. Para tempo real é preciso um backend/GTFS-realtime.
- **Feriados e vigência:** o script lê `calendar_dates.txt` e guarda um horário especial para cada data com exceção a partir da data de referência (`resumo.json`: `calendario` e `gerado_em`; por sentido, `especiais`). Só entram serviços vigentes na data de referência (`--data AAAAMMDD`, padrão hoje). Datas sem exceção no feed usam o horário do dia da semana. **Regenere os dados antes do vencimento do feed**: o app avisa na tela quando o feed venceu ou quando os dados têm mais de 60 dias.
- Os horários do feed são validados ao carregar (`cleanSentidos`): janela inválida é descartada e a linha segue funcionando.
- As correções estão sendo feitas **uma de cada vez**, na ordem de gravidade do `error.md`, e cada uma só avança depois de testada. O que já foi corrigido está marcado com ✅ no `error.md`.

## Histórico de versões

| Versão | O que mudou |
|--------|-------------|
| **v0.2.51** | ✅ Ida e volta desenhadas lado a lado no mapa (`error.md` A-40). Novo `scripts/ajustar_trajetos.py` para encaixar os traçados nas ruas: `python scripts/ajustar_trajetos.py --linha 2437` testa uma linha; sem `--linha`, ajusta todas (A-39). |
| v0.2.50 | ✅ Lote 10 (planejador): "Chegar até" acha a última saída que chega a tempo, não sugere horário que já passou e avisa quando a caminhada real estoura o horário; busca de endereço antiga não aparece mais sob texto novo (`error.md` A-28, A-29, A-32). |
| v0.2.49 | ✅ Lote 9 (contas): o link do e-mail funciona mesmo depois de um login sem "Manter conectado"; falha na exclusão da conta não apaga mais a foto; sem conexão, a sessão e as cópias locais são mantidas (`error.md` A-27, A-30, A-31). |
| v0.2.48 | 🔍 Só documentação: nova verificação registrada no `error.md` (seção 11). |
| v0.2.47 | ✅ Lote final (`error.md` 3.7, 3.8, 4.2, 4.3): foto só JPG/PNG/WebP até 15 MB; exclusão de conta exige senha recente no servidor (migração 5); mapa no endereço oficial do OpenStreetMap e provedores configuráveis; metrô e VLT com nomes legíveis. |
| v0.2.46 | ✅ `error.md` A-20 e A-26: saudação, arquivo exportado e data do relato no horário do Recife; tela da linha cabe em celulares estreitos. |
| v0.2.45 | ✅ Lote 8 da auditoria (`error.md` A-13, 4.4, 4.6): documentos atualizados, crédito do OpenStreetMap com link, ícone na aba e cor da barra do navegador. |
| v0.2.44 | ✅ Lote 6 da auditoria (`error.md` A-11, A-19, 2.12): mapa e planejador usam a mesma busca de endereço; código sem uso removido; ids dos ícones com prefixo. |
| v0.2.43 | ✅ Lote 4b da auditoria (`error.md` A-18): nenhum texto abaixo de 12 px; descrições de Configurações e Perfil aparecem inteiras. |
| v0.2.42 | ✅ Linhas do ônibus seguem o traçado oficial no mapa e no planejador (antes o planejador ligava as paradas com retas); Lote 5 da auditoria: abas por setas, foco no título ao trocar de tela, ícones ocultos para leitor de tela, um título principal e uma região principal por tela. |
| v0.2.41 | ✅ Lote 4 da auditoria (`error.md` A-10, A-14, A-17, A-21, A-22, A-24): botões de zoom no mapa; texto pequeno da tela da linha mais legível no tema claro; erros dos formulários ligados aos campos para leitor de tela; avisos lidos por leitor de tela; passo a pé de 0 m some do planejador. |
| v0.2.40 | ✅ Planejador: o passo a passo e o mapa abrem logo abaixo da opção escolhida e mudam de lugar ao escolher outra; e-mail de contato corrigido para outlook.com (`error.md` A-06); sem erro de console ao trocar de opção (A-23). |
| v0.2.39 | ✅ Lote 2 da auditoria (`error.md` A-05, A-15, A-16): o Voltar da linha leva à tela de onde você veio; o planejador guarda a busca ao abrir uma linha e voltar; aviso quando a linha não existe; recarregar no meio da troca de senha mantém a tela de nova senha. |
| v0.2.38 | ✅ Lote 1 da auditoria (`error.md` A-01 a A-04, A-08, A-09): cartões sem corte em celulares pequenos; lotação marcada como simulada e espera como estimativa do terminal; textos sem prometer tempo real. `error.md` ganha a auditoria completa e o plano de lotes. |
| v0.2.37 | ✅ 2.3 conferido (já resolvido). Novo item 3.8 no `error.md` (exclusão de conta exige login recente, migração antes de abrir ao público). Adicionado `THREAT-MODEL.md`: modelo de ameaças em rascunho para o dono revisar. |
| **v0.2.36** | ✅ Nomes de parada por rua e sentido (pedido do usuário): script `scripts/nomear_paradas.py`, arquivo opcional `paradas_nomes.json`, nome novo em todo o app e original preservado e oculto. O arquivo gerado precisa ser commitado para valer (veja [Nomes de parada](#nomes-de-parada)). Mapa: pino só nas paradas que já tinham nome. |
| **v0.2.35** | ✅ Lote de layout/CSS (`error.md` 1.26, 2.1, 2.10, 2.11, 4.5, 4.7, 5.7, 5.9): alvos de toque maiores (≥ 32 px na maioria), contraste corrigido ("Ver todos", títulos dos cabeçalhos, cartões escuros do Início), CSS sem regras duplicadas e sem estilos inline no painel/popup do mapa, `z-index` no CSS, reserva `vh` para `dvh`, fonte Inter com peso 500. Visual igual ao anterior fora dessas correções (comparado por estilos computados em 104 telas). |
| v0.2.34 | ✅ `error.md` 1.22: o × (e a seta de voltar) da busca do mapa não saem mais da barra em telas estreitas (280/320 px); os dois botões também ganharam alvo de toque de 32 px (antes ~14 px). |
| v0.2.33 | ✅ `error.md` 1.18: a nota abaixo do medidor de lotação não contradiz mais o nível "Cheio" (antes dizia "Ainda há espaço para ficar em pé"; agora "Ônibus cheio: assentos ocupados e pouco espaço em pé"). |
| v0.2.32 | ✅ `error.md` 5.4 (acessibilidade do mapa): a alça do painel inferior vira um botão "Fechar painel" (teclado, leitor de tela, alvo de toque de 25 px; desabilitado com o painel fechado), a tecla Esc fecha o painel e os botões Favoritas/Paradas informam `aria-pressed`. Visual igual ao anterior. |
| v0.2.31 | ✅ `error.md` 5.3 (acessibilidade): o cartão de linha deixa de ser um `role="link"` com botão dentro; agora o nome da linha é um link de verdade que cobre o cartão e o botão de favoritar é separado (leitor de tela e teclado: Tab vai do link ao botão, Enter abre a linha). A seta "›" da espera não é mais lida. |
| v0.2.30 | **Planeje sua viagem** (`#planejar`): rota entre partida e chegada com a pé, 1 linha ou 1 baldeação (ônibus e metrô), sair agora / sair às / chegar até, passo a passo, mapa da opção e trecho a pé pelas ruas (OpenStreetMap, com estimativa em linha reta se o serviço falhar). Motor em `src/lib/planner.js` (25 testes em `tests/planner.test.js`). CSP libera `routing.openstreetmap.de`; Política de Privacidade atualizada (26/12/2026). |
| v0.2.29 | Backend, entrega 4 de 4 (`error.md` 3.1 ✅): Política de Privacidade, **exportar meus dados** e **excluir minha conta** (confirmação por senha; função `delete_my_account` no banco, sem chave secreta nem Edge Function); sair da conta apaga as cópias locais e o app limpa cópias de contas antigas ao abrir. Mapa: o cartão da linha buscada tem a mesma largura e posição da barra de busca, o nome da linha aparece inteiro e os botões flutuantes descem para não cobrir o "Detalhes" (`error.md` 1.27). Migração `20261225100000_excluir_conta.sql`. |
| **v0.2.28** | Backend, entrega 3 de 4 (`error.md` 3.1): linhas favoritas, **paradas favoritas**, viagem atual e foto de perfil passam a ficar na conta (valem em qualquer aparelho; sem rede o app usa a última cópia e avisa que não salvou). Perfil ganha "Paradas favoritas" (atalho para a lista no mapa) e o botão do mapa passa a se chamar "Favoritas". Migração `20261224230000_paradas_favoritas.sql`: tabela `favorite_stops` e códigos de linha de até 20 caracteres (as linhas `METRO_CENTRO1/2` têm 13). |
| **v0.2.27** | Backend, entrega 2 de 4 (`error.md` 3.1, 1.24, 1.25, 3.2 parcial, 3.5): cadastro e login pelo Supabase com confirmação de e-mail, "esqueci minha senha" e tela de nova senha; sessão validada no servidor; contas locais antigas deixam de existir; perfil só com nome (telefone e endereço removidos, migração `20261224180000_perfil_so_nome.sql`); CSP libera `*.supabase.co`. Exige as variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_KEY` no Vercel. |
| **v0.2.26** | Backend, entrega 1 de 4 (`error.md` 3.1): `supabase/` com migração SQL (perfil, favoritos, viagem atual, bucket privado de fotos), regras de acesso por usuário (RLS) e 65 testes. **O app não mudou:** o login continua local até a entrega 2. A migração é aplicada à mão no SQL Editor do Supabase (projeto de desenvolvimento primeiro). |
| **v0.2.25** | Segurança (`error.md` S2 e S3): validação estrita de `route_url` no gerador GTFS e de `bus.url` no app; somente HTTPS do host oficial `virtual.granderecife.pe.gov.br`; testes automatizados JS/Python. |
| v0.2.24 | Segurança (`error.md` S1 e 3.6): cabeçalhos HTTP no `vercel.json` (Content-Security-Policy, nosniff, anti-iframe, Referrer-Policy, Permissions-Policy, COOP); o script do tema saiu do `index.html` para `public/tema.js` (CSP sem script inline). |
| v0.2.23 | Correções da auditoria dos horários (`error.md` F1 a F9): horários especiais de feriado (24/12, 25/12, 31/12, 01/01), só serviços vigentes, aviso de feed desatualizado, fuso fixo de Recife, dados inválidos não derrubam o app, "Sem horário" e "a cada ~N min", destino em cada sentido. |
| v0.2.22 | Integração GTFS, passos 4 e 5: quadro de horários por tipo de dia e sentido, espera estimada pelo horário real ("Volta 04:15" fora do horário), link "Ver no site oficial" e créditos ao Grande Recife Consórcio em Configurações. Corrige o layout desktop da tela da linha (itinerário fora de lugar na v0.2.21). |
| v0.2.21 | Dados reais do GTFS do Grande Recife: 400 linhas (lista paginada e busca), itinerário real Ida/Volta na tela da linha, terminais e paradas reais no mapa e trajeto da linha desenhado (`error.md` 7.1, passos 1 a 3). Lotação e espera seguem simuladas. |
| v0.2.20 | Tela de erro: se uma tela falhar ao ser desenhada, aparece "Algo deu errado" com os botões Recarregar e Sair da conta, em vez de uma página em branco (`error.md` 1.23). |
| v0.2.19 | Varredura de código e interface: o `error.md` ganhou os itens 1.22 a 1.26 e 5.10 e teve o status de itens antigos atualizado. Nenhuma mudança no comportamento do app. |
| v0.2.18 | Pinos do itinerário na tela da linha voltam a ser redondos (eram espremidos para 18×28 px); o pino de início/fim não encolhe mais (`error.md` 1.17). |
| v0.2.17 | Popup do mapa passa a ter a largura do conteúdo (o Leaflet media a largura antes da fonte carregar), para o título nunca ficar sob o botão × (`error.md` 1.16). |
| v0.2.16 | O título da aba do navegador em `#mapa` passa a ser "Mapa de Linhas - Empty-Bus", como nas outras telas (`error.md` 1.15). |
| v0.2.15 | Em navegador sem Web Crypto (ex.: página aberta por HTTP fora do localhost), o aviso fica visível nas duas abas e os botões Entrar e Criar conta ficam desativados; Enter no formulário também não faz nada (`error.md` 1.14). |
| v0.2.14 | O telefone do perfil só aceita números, espaços, parênteses, `+` e `-`; letras e outros símbolos são recusados com aviso (`error.md` 1.13). |
| v0.2.13 | No mapa, uma busca sem resultado (número de linha inexistente, menos de 3 letras, endereço não encontrado ou erro do serviço de endereço) volta a mostrar todas as paradas, em vez de manter os marcadores da busca anterior (`error.md` 1.12). |
| v0.2.12 | O filtro da tela Linhas (Todas / Mais próximos / Favoritos) vale só para a visita: ao voltar em `#linhas` ele recomeça em "Todas", e `#linhas?filtro=fav` abre em "Favoritos" (`error.md` 1.11). |
| v0.2.11 | **Novo fluxo de Reportar lotação** (`error.md` 1.20): "Entrei no ônibus" > sentado(a) ou em pé > aviso com a lotação atual, tudo na mesma tela. Os botões Vazio/Moderado/Cheio saíram. Corrigido também um redirecionamento errado ao sair da tela da linha (`error.md` 1.21). |
| v0.2.10 | **Contagem de lotação corrigida** (`error.md` 1.19): a lotação passa a ser o número estimado de pessoas a bordo (0 a 70) e o status vem das faixas Vazio 0 a 15, Moderado 16 a 40, Cheio 41 a 70. Os botões mostram "relatos" (antes "pessoas", o que confundia com a lotação), a tela da linha mostra "Cerca de N pessoas a bordo" e "Seu relato: ...". |
| v0.2.9 | O medidor de ocupação da tela da linha usa uma escala simétrica de 5 segmentos: Vazio 1/5, Moderado 3/5 e Cheio 5/5 (antes "Cheio" parava em 4/5) (`error.md` 1.10). |
| v0.2.8 | Empate na lotação não favorece mais "Cheio": com relatos empatados (ou nenhum relato) a linha aparece como "Moderado" (`error.md` 1.9). Os itens 1.7 e 1.8 já estavam resolvidos pela migração para React e foram conferidos por teste. |
| v0.2.7 | Salvar o perfil passou a ser **tudo ou nada** (`error.md` 1.6): se a gravação do telefone/endereço falhar, o nome volta ao valor anterior e o usuário é avisado de que nada foi alterado. |
| v0.2.6 | **Migração para Vite + React (JavaScript).** Cada tela virou um componente; o roteador por hash, as URLs, o CSS, as chaves do `localStorage` e o comportamento são os mesmos da v0.2.5 (comparado por screenshots em 390 e 1440 px, claro e escuro, e por mais de 100 verificações automáticas). Leaflet e Font Awesome passam a vir do npm; a versão do app vem do `package.json`. Nenhum item do `error.md` foi corrigido ou alterado nesta versão. |
| **v0.2.5** | A busca de linhas (Início e Linhas) agora também encontra por **destino ou região**: ruas, bairros e pontos do itinerário de cada linha, sem diferenciar maiúsculas/acentos (`error.md` 1.5). |
| **v0.2.4** | Busca por **endereço** no mapa e na Home (`error.md` 1.4): se não houver parada/linha com o texto, o endereço é procurado no Nominatim (OpenStreetMap) na região do Recife; 1 resultado vai direto ao pino, vários viram uma lista para escolher; o popup mostra a parada mais próxima. Uso leve do serviço público: só no Enter, mínimo de 1,1 s entre pedidos, cache e tempo limite de 8 s. |
| **v0.2.3** | Nova tela **Reportar problema** (Configurações > Suporte), que abre um e-mail pronto para o desenvolvedor; versão do app em um único lugar (`js/versao.js`), usada em "Sobre o app" e nos relatos (antes estava fixa em 1.0.0). |
| v0.2.2 | Favoritos de linhas, relatos de lotação e paradas favoritas passam a ser de cada conta (`error.md` 1.3); dados de antes da atualização migram para o primeiro usuário que entrar. |
| v0.2.1 | Layout responsivo/desktop com `@media`; modo escuro em todas as telas (`error.md` 1.1); atribuição do OpenStreetMap sempre visível acima do painel do mapa (1.2); foco do teclado visível em superfícies claras e na busca do mapa (5.1). |
| v0.2 | Arquivos separados em `index.html`, `css/` e `js/`, com revisão registrada em `error.md` (sem alterações de código). |

## Nomes de parada

O GTFS tem cerca de 6,3 mil paradas sem nome (de 6,8 mil). O script `scripts/nomear_paradas.py` dá um nome a cada uma com base na rua onde ela está (OpenStreetMap) e no sentido do ônibus.

**Como gerar (no seu computador, precisa de internet e Python 3, sem instalar nada):**

```
python3 scripts/nomear_paradas.py
```

Demora de 10 a 20 minutos (baixa as ruas do Grande Recife do Overpass em blocos e guarda em `scripts/cache_osm/`, que o `.gitignore` ignora; uma segunda execução usa o cache). Também aceita `--osm arquivo.json` (ruas já baixadas) e `--renomear-terminais`. Ele cria `src/data/gtfs/paradas_nomes.json`; faça commit desse arquivo.

**Regras:**
- Nome = `Rua, sentido Ponto-cardeal (nº N)`. O ponto cardeal vem da direção em que os ônibus andam na rua; se a direção não for clara, sai só `Rua (nº N)`. O número `N` segue a ordem de viagem dentro de cada rua e sentido, para que duas paradas nunca tenham o mesmo nome. Se o GTFS mudar, a numeração pode mudar.
- Terminais, estações e pátios mantêm o nome original (use `--renomear-terminais` para mudar).
- O nome original fica guardado (4º item de cada parada em memória) e continua sendo usado no destino da linha ("Sentido: ..."), no início/fim do itinerário e na busca de linhas. A busca também acha pelo nome novo.
- No mapa, só as paradas que já tinham nome ganham pino e entram na lista; as demais aparecem como pontos no zoom alto, mas podem ser achadas pela busca.
- Sem o arquivo `paradas_nomes.json` o app funciona como antes (usa os nomes do GTFS).
- Dados das ruas: © colaboradores do OpenStreetMap (ODbL).

## Dependências externas

- [Supabase](https://supabase.com/) (contas e banco; `@supabase/supabase-js`)
- [React 18](https://react.dev/), [Vite](https://vite.dev/) e [Leaflet 1.9.4](https://leafletjs.com/) (npm); tiles do OpenStreetMap / Esri
- [Font Awesome 6.4.0](https://fontawesome.com/) (npm)
- [Google Fonts — Inter](https://fonts.google.com/specimen/Inter) (link no `index.html`)
- Ruas para nomear paradas (só no script, não no app): [Overpass/OpenStreetMap](https://overpass-api.de/)
- Busca de endereços: [Nominatim](https://nominatim.org/) (OpenStreetMap)
- Rota a pé do planejador: serviço público do OpenStreetMap Alemanha (`routing.openstreetmap.de`, baseado em OSRM); uso leve (1 pedido por vez, cache). Para uso em produção com muitos usuários, troque por um serviço próprio ou contratado.
