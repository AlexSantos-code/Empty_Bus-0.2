# error.md — Revisão do Empty-Bus

Revisão inicial feita sobre `empty-bus03-completo.html`: o conteúdo foi separado em `index.html`, `css/style.css` e `js/*.js` (a união dos arquivos é equivalente ao original, ignorando espaços em branco) e todos os scripts passam em `node --check`.

Os itens abaixo são problemas encontrados. As correções estão sendo feitas **uma de cada vez**, da maior para a menor gravidade, e cada uma só avança depois de testada. Os itens já corrigidos levam ✅ e a versão em que saíram; os demais **ainda não foram corrigidos**.

Gravidade: 🔴 alta · 🟠 média · 🟡 baixa

## Andamento

| Versão | Itens corrigidos |
|--------|------------------|
| v0.2.1 | ✅ 1.1 modo escuro em todas as telas · ✅ 1.2 atribuição do mapa visível · ✅ 5.1 foco do teclado visível |
| v0.2.2 | ✅ 1.3 favoritos, relatos e paradas favoritas separados por usuário |
| v0.2.3 | novo: tela Reportar problema (e-mail) e versão do app em um único lugar (`js/versao.js`); nenhum item do `error.md` corrigido nesta versão |
| v0.2.4 | ✅ 1.4 busca por endereço no mapa e na Home |
| v0.2.5 | ✅ 1.5 busca de linhas por destino/região |
| v0.2.6 | migração para Vite + React (mesma aparência e comportamento da v0.2.5); nenhum item do `error.md` corrigido nesta versão |
| v0.2.7 | ✅ 1.6 salvar perfil é tudo ou nada |
| v0.2.8 | ✅ 1.7 e ✅ 1.8 (já resolvidos pela migração, conferidos por teste) · ✅ 1.9 empate na lotação |
| v0.2.9 | ✅ 1.10 medidor de ocupação com escala 1/3/5 |
| v0.2.10 | ✅ 1.19 contagem de lotação (pessoas a bordo e faixas 0-15 / 16-40 / 41-70) |
| v0.2.11 | ✅ 1.20 novo fluxo de reportar lotação (entrei > sentado/em pé > aviso) · ✅ 1.21 redirecionamento errado ao sair da tela da linha |
| v0.2.12 | ✅ 1.11 filtro de linhas não persiste entre visitas |
| v0.2.13 | ✅ 1.12 busca sem resultado no mapa restaura as paradas |
| v0.2.14 | ✅ 1.13 telefone aceitava letras e símbolos |
| v0.2.15 | ✅ 1.14 sem Web Crypto os formulários continuavam ativos |
| v0.2.16 | ✅ 1.15 título de #mapa sem "- Empty-Bus" |
| v0.2.17 | ✅ 1.16 título do popup do mapa cortado pelo × |
| v0.2.18 | ✅ 1.17 pinos ovais do itinerário |
| v0.2.19 | varredura de código e interface: novos 1.22 a 1.26 e 5.10, status atualizado de itens antigos; nenhum item corrigido nesta versão |
| v0.2.20 | ✅ 1.23 página em branco quando uma tela falha |
| v0.2.21 | ✅ integração GTFS (7.1, passos 1 a 3): linhas, itinerário e paradas/trajeto no mapa reais |
| v0.2.22 | ✅ integração GTFS (7.1, passos 4 e 5): horários, espera estimada, crédito e link oficial |
| v0.2.23 | ✅ auditoria da v0.2.22: F1 a F9 (feriados, vigência, feed vencido, fuso, dados inválidos, linha sem horário, intervalo longo, n inválido, sentido) |
| v0.2.24 | ✅ S1 e 3.6: cabeçalhos de segurança e Content-Security-Policy no `vercel.json` |
| v0.2.25 | ✅ S2 e S3: validação do link oficial no app e no gerador GTFS; somente HTTPS do host oficial |
| v0.2.26 | 🔄 3.1 backend, entrega 1 de 4: banco Supabase + RLS + 65 testes (`supabase/`); app sem mudança |
| v0.2.29 | ✅ 3.1 backend, entrega 4 de 4: política de privacidade, exportar e excluir conta (LGPD), limpeza das cópias locais; ✅ 1.27 cartão da linha no mapa |
| v0.2.28 | 🔄 3.1 backend, entrega 3 de 4: favoritos (linhas e paradas), viagem e foto na conta; "Paradas favoritas" no Perfil; limite de código de linha corrigido (METRO_CENTRO1/2) |
| v0.2.27 | 🔄 3.1 backend, entrega 2 de 4: login, cadastro e recuperação de senha pelo Supabase; ✅ 1.24 e 1.25; 3.2 e 3.5 parciais; perfil só com nome |

**Onde ficou cada arquivo desde a v0.2.6** (as colunas "Arquivo" abaixo guardam os nomes da v0.2.x):

| v0.2.x | v0.2.6 |
| v0.2.30 | novo recurso pedido: **Planeje sua viagem** (`#planejar`, seção 7.3); nenhum item do `error.md` corrigido nesta versão |
| v0.2.31 | ✅ 5.3 cartão de linha acessível (link + botão separados) |
| v0.2.32 | ✅ 5.4 alça do painel do mapa acessível e `aria-pressed` nos botões do painel |
| v0.2.33 | ✅ 1.18 texto da lotação coerente com o medidor |
| v0.2.34 | ✅ 1.22 × da busca do mapa em telas estreitas (+ alvo de toque) |
| v0.2.35 | ✅ lote de layout/CSS: 1.26, 2.1, 2.10, 2.11, 4.5, 4.7, 5.7, 5.9 |
| v0.2.36 | ✅ pedido do usuário: nomes de parada por rua e sentido (script + arquivo opcional; falta gerar e commitar `paradas_nomes.json`) |
| v0.2.37 | ✅ 2.3 (já resolvido pela migração para React); novo item 3.8 (exclusão de conta exige login recente; migração fica para o final); `THREAT-MODEL.md` adicionado (rascunho, aguarda revisão do dono) |
| v0.2.38 | ✅ Lote 1 (seções 9 e 10): A-01, A-02, A-03, A-04, A-08, A-09; auditoria completa registrada e plano de lotes |
| v0.2.39 | ✅ Lote 2 (seção 10): A-05, A-15, A-16; achado A-23 registrado |
| v0.2.40 | ✅ Planejador: passo a passo abre abaixo da opção escolhida (pedido do usuário); A-06 e A-23 corrigidos; A-24 registrado |
| v0.2.41 | ✅ Lote 4 (seção 10): A-10, A-14, A-17, A-21, A-22, A-24 |
| v0.2.42 | ✅ Lote 5 (seção 10): 5.5, 5.6, 5.8, 5.10; A-25 (linhas do ônibus fora das ruas no mapa) |
| v0.2.43 | ✅ Lote 4b (seção 10): A-18; A-26 registrado |
| v0.2.44 | ✅ Lote 6 (seção 10): A-11, A-19, 2.12; M-05 registrada (melhoria opcional) |
| v0.2.45 | ✅ Lote 8 (seção 10): A-13, 4.4, 4.6; uso sem internet (A-12) adiado pelo usuário |
| v0.2.46 | ✅ A-20 (data e saudação no fuso do Recife) e A-26 (tela da linha em telas estreitas) |
| v0.2.47 | ✅ Lote final (seção 10): 3.7 e nomes legíveis; 3.8, 4.2 e 4.3 com o código pronto e passos do dono pendentes; 3.5 depende do painel |
| v0.2.48 | 🔍 Nova verificação depois do lote final (seção 11): A-27 a A-38 registrados; A-23 reaberto. Só documentação |
| v0.2.49 | ✅ Lote 9 (contas): A-27, A-30 e A-31 corrigidos |
| v0.2.50 | ✅ Lote 10 (planejador): A-28, A-29 e A-32 corrigidos |
| v0.2.51 | ✅ A-40 (ida e volta paralelas); 🟡 A-39 (script para ajustar traçados às ruas) |
|--------|--------|
| `js/auth.js` | `src/lib/auth.js` (+ `AuthContext.jsx`) |
| `js/login.js` | `src/screens/Login.jsx` |
| `js/linhas.js` | `src/screens/Main.jsx` (Início e Linhas), `src/screens/Bus.jsx` (Linha), `src/components/BusItem.jsx`, `src/lib/DataContext.jsx` (favoritos, relatos, buscas), `src/lib/lines.js`, `src/data/gtfs/` |
| `js/mapa.js` | `src/screens/MapScreen.jsx`, `src/data/gtfs/` |
| `js/config.js` | `src/screens/Config.jsx` e `src/screens/Profile.jsx` |
| `js/reportar.js` | `src/screens/Report.jsx` |
| `js/rotas.js` | `src/App.jsx` e `src/lib/router.js` |
| `js/versao.js` | `"version"` do `package.json` (`src/lib/version.js`) |
| `css/style.css` | `src/styles/style.css` |

**Ordem de trabalho atual: seção 10 (lotes).**

Pendentes de gravidade 🔴: nenhum (o **3.1** foi resolvido com o backend Supabase em 4 entregas, v0.2.26 a v0.2.29). A ordem atual de trabalho está no plano de lotes (seção 10). O **3.8** (exclusão de conta) fica para antes de abrir ao público.

Achados novos na varredura da v0.2.19 (código e interface, 7 telas em 320, 390 e 1280 px, tema claro e escuro, rotas inválidas, armazenamento corrompido): **1.22** a **1.26** e **5.10**; também há atualização de status nos itens 2.2, 2.4, 2.5, 3.3, 3.4, 5.2, 5.7, 5.8 (marcados "varredura v0.2.19"). Ainda abertos de antes: **1.18** e **5.9**.

Auditoria da v0.2.22 (seção 8): **F1** a **F9** corrigidos na v0.2.23; **S1** corrigido na v0.2.24; **S2** e **S3** corrigidos na v0.2.25.

---

## 1. Bugs e comportamento incorreto

| # | Gravidade | Arquivo | Problema |
|---|-----------|---------|----------|
| 1.1 | ✅ 🔴 | `js/config.js` + `css/style.css` | **Modo escuro só afeta Configurações e Perfil.** O tema é aplicado em `<html data-tema>`, mas o CSS só reage em `.cf` e `.cf-err`. Login, Início, Linhas, Linha e Mapa continuam claros. **✅ Corrigido na v0.2.1:** o tema vale em todas as telas (bloco "MODO ESCURO" no fim de `style.css`), só os tiles de ruas do mapa são escurecidos (classe `tiles-ruas`) e o tema salvo é aplicado no `<head>` para não piscar. |
| 1.2 | ✅ 🔴 | `js/mapa.js` / `css/style.css` | **O bottom sheet cobre a atribuição do Leaflet/OSM** (canto inferior), que fica atrás do painel com `z-index: 1000`. A licença do OpenStreetMap exige atribuição visível. **✅ Corrigido na v0.2.1:** o `mapa.js` mede a altura do painel (variável `--sheet-h`) e a atribuição sobe acima dele (abaixo de 900 px); em telas baixas a lista do painel é limitada e, com o celular deitado, os botões flutuantes ficam ao lado da busca. Testado em 36 combinações de tamanho, painel e tema. |
| 1.3 | ✅ 🟠 | `js/linhas.js`, `js/mapa.js`, `js/config.js` | **Dados não são separados por usuário.** O perfil usa `painel:perfil:<id>`, mas favoritos de linhas (`painel:linhas-favoritas`), relatos de lotação (`painel:relatos`) e favoritos de paradas (`painel:favoritos`) são globais. Dois usuários no mesmo navegador compartilham tudo isso. **✅ Corrigido na v0.2.2:** as três chaves passam a ser `<chave>:<id do usuário>` (`Auth.readUserData/writeUserData` em `auth.js`). Além das chaves globais, havia um segundo problema: favoritos e votos eram lidos só quando a página carregava, e logout/login não recarregam a página, então a conta seguinte herdava os dados da anterior *na memória* e os regravava no armazenamento dela. Agora `linhas.js` e `mapa.js` recarregam os dados quando o usuário muda (e a busca e o filtro do usuário anterior são limpos). Os dados antigos (chaves globais) migram para o primeiro usuário que entrar depois da atualização e a chave antiga é removida. Testado com duas contas na mesma aba, com recarga da página e com a migração (19 verificações). |
| 1.4 | ✅ 🟠 | `js/mapa.js` | **Busca por endereço não funciona**, embora o campo diga "Buscar endereço, linha de ônibus...". Só procura nome de parada ou número de linha. Na Home, Enter com um endereço leva ao mapa e resulta em "Nenhuma parada ou linha encontrada". **✅ Corrigido na v0.2.4:** sem parada/linha correspondente, o `mapa.js` busca o endereço no Nominatim (OpenStreetMap), limitado ao Grande Recife, só ao apertar Enter (texto de 3+ letras; números curtos continuam sendo linha). Um resultado leva direto ao pino roxo com popup (endereço, parada mais próxima e distância, botão "Ir para a parada"); vários viram uma lista no painel inferior. Proteções: intervalo mínimo de 1,1 s, cache, tempo limite de 8 s, respostas antigas ignoradas, coordenadas validadas e todo texto do serviço exibido como texto (sem HTML). Mensagens próprias para sem conexão, limite de uso (429), serviço fora do ar e nenhum resultado. A Home usa o mesmo caminho (`#mapa?q=`). Testado com respostas simuladas (22 verificações); o serviço real não pôde ser acessado no ambiente de teste. **Observação:** o texto buscado é enviado a um serviço de terceiros (Nominatim/OSM). |
| 1.5 | ✅ 🟠 | `js/linhas.js` | **A busca não considera "destinos ou região"** (placeholder da tela Linhas). `matches()` só compara `line`, `name` e `direction`; as paradas em `via` não entram, e todas as linhas têm direção "Centro". **✅ Corrigido na v0.2.5:** `matches()` também compara as paradas do itinerário (`via`), então "Aurora", "Pina" ou "Mercado" acham as linhas que passam por ali (sem diferenciar acento ou maiúscula), tanto em Linhas quanto no Início. Testado com 16 verificações. **Observação:** todas as linhas ainda têm direção "Centro" nos dados de exemplo; isso se resolve com dados reais. |
| 1.6 | ✅ 🟠 | `js/config.js` | **Salvar perfil não é atômico.** `Auth.updateName()` grava o nome antes de `writeProfile()`. Se a segunda gravação falhar, o nome muda mas telefone e endereço não, e o usuário vê erro. **✅ Corrigido na v0.2.7:** `saveProfile()` (`src/lib/profile.js`) grava o nome e, em seguida, telefone e endereço; se a segunda gravação falhar, o nome anterior é restaurado e a mensagem diz "Nada foi alterado". Se até o desfazer falhar, o aviso diz que o nome pode ter sido alterado. Testado simulando falhas de gravação em cada etapa (12 verificações). |
| 1.7 | ✅ 🟠 | `js/mapa.js` | **Toast de erro aparece na tela errada.** Se o Leaflet não carregar, `toast('Não foi possível carregar o mapa...')` roda no carregamento, inclusive na tela de login, e o `return` impede o registro do listener de rota. **✅ Resolvido na v0.2.6 (migração), conferido na v0.2.8:** o Leaflet agora vem junto do build (npm), então não há mais falha de carregamento por CDN; o aviso do mapa só existe dentro da tela do mapa. Conferido: a tela de login não mostra nenhum aviso. |
| 1.8 | ✅ 🟡 | `js/linhas.js` | **Lista não é redesenhada pelo `tick()`.** O filtro "Mais próximos" (`minutes <= 10`) e o `aria-label` dos cards só atualizam em interação; um ônibus que passa de 11 para 10 min continua fora da lista, e o `aria-label` fica desatualizado. **✅ Resolvido na v0.2.6 (migração), conferido na v0.2.8:** o tempo de espera é estado do React, então a lista, o filtro "Mais próximos" e o `aria-label` são recalculados a cada minuto. Testado com relógio simulado: depois de 2 min a linha 412 (12 → 10 min) entra sozinha em "Mais próximos" e o `aria-label` da 201 passa de 3 para 2 min. |
| 1.9 | ✅ 🟡 | `js/linhas.js` | **Empate favorece "Cheio".** Em `statusFor`, `full >= mid && full >= empty` retorna "Cheio" em qualquer empate (ex.: todos zerados ou 0/0/0). **✅ Corrigido na v0.2.8:** `statusFor()` (`src/lib/occupancy.js`) agora só dá "Cheio" ou "Vazio" quando uma das opções tem mais relatos que as outras; qualquer empate (inclusive 0/0/0) resulta em "Moderado", o meio-termo. Testado com 13 combinações de relatos. **Substituído na v0.2.10 (1.19):** o status deixou de vir da maioria dos relatos e passou a vir das faixas de pessoas a bordo, então não existe mais empate. |
| 1.10 | ✅ 🟡 | `js/linhas.js` | **Medidor inconsistente:** `LEVEL = { full: 4, mid: 3, empty: 1 }` de 5 níveis. "Cheio" nunca chega a 5/5 e "Moderado" fica em 3/5 sem critério claro. **✅ Corrigido na v0.2.9:** `METER_LEVEL` (`src/lib/occupancy.js`) define Vazio = 1, Moderado = 3 e Cheio = 5 de 5 segmentos, e o `aria-label` do medidor usa esses mesmos valores. Testado nas 5 linhas de exemplo e depois de votar. |
| 1.11 | ✅ 🟡 | `js/linhas.js` | **Filtro persiste entre visitas.** Depois de `#linhas?filtro=fav`, o filtro "Favoritos" continua ativo ao voltar em `#linhas` sem parâmetro. **✅ Corrigido na v0.2.12:** o filtro passou a ser da visita (estado da própria tela `Lines`, em `src/screens/Main.jsx`): cada entrada em `#linhas` começa em "Todas", ou em "Favoritos" quando vem de `?filtro=fav`. A busca por texto continua guardada enquanto a conta está logada. Testado com 9 verificações (sair e voltar, Perfil > Linhas favoritas, abrir uma linha e voltar). |
| 1.12 | ✅ 🟡 | `js/mapa.js` | `search()` sem resultado só mostra toast; o mapa mantém os marcadores filtrados da busca anterior. **✅ Corrigido na v0.2.13:** em `search()` (`src/screens/MapScreen.jsx`), sem resultado local o mapa volta a mostrar todas as paradas antes de avisar (também quando a busca de endereço não acha nada ou falha). Testado com 10 verificações. |
| 1.13 | ✅ 🟡 | `js/config.js` | Telefone só valida a quantidade de dígitos; letras e símbolos são aceitos (ex.: `81 abc 91234-5678`) e gravados como estão. **✅ Corrigido na v0.2.14:** `src/screens/Profile.jsx` recusa telefone com caracteres fora de números, espaços, `( ) + -`, com a mensagem "Telefone inválido. Use só números, espaços, ( ) e -.". Testado com 9 verificações. |
| 1.14 | ✅ 🟡 | `js/login.js` | Se não há Web Crypto, só aparece um aviso: os formulários continuam ativos e falham com mensagem genérica. **✅ Corrigido na v0.2.15:** `src/screens/Login.jsx` desativa os botões e ignora o envio quando não há Web Crypto, e o aviso permanece também na aba Cadastrar. Testado com 7 verificações. |
| 1.15 | ✅ 🟡 | `js/rotas.js` | Título de `#mapa` é "Mapa de Linhas" (sem "- Empty-Bus"), diferente das outras telas. **✅ Corrigido na v0.2.16:** `TITLES.mapa` em `src/App.jsx` agora é "Mapa de Linhas - Empty-Bus". Testado com 7 verificações (título de todas as telas). |
| 1.16 | ✅ 🟡 | `js/mapa.js` | **Título do popup cortado.** O botão de fechar (×) do Leaflet fica sobre o texto: "Terminal Central" aparece como "Terminal Centra". *(achado na v0.2.1)* **✅ Corrigido na v0.2.17 (preventivo):** no build atual não consegui reproduzir o corte (em 320 e 390 px, tema claro e escuro, o título já ficava à esquerda do ×). A causa provável é o Leaflet fixar a largura do popup antes da fonte Inter carregar; `style.css` agora usa `width: max-content` (máx. 260 px) no `.leaflet-popup-content`. Confirme no Vercel com uma parada de nome longo (ex.: Terminal Integrado Joana Bezerra) e avise se o corte voltar. 20 verificações. |
| 1.17 | ✅ 🟡 | `css/style.css` | **Pinos do itinerário ovais.** Na tela da linha, os pinos de início e fim aparecem ovais em vez de redondos (visto em 360 px e no desktop). *(achado na v0.2.1)* **✅ Corrigido na v0.2.18:** causa reproduzida (pino do fim com 28 px + borda dentro de uma caixa de 28 px era espremido para 18×28). `.bd-pin::after` em `src/styles/style.css` agora tem `box-sizing: border-box`, `flex: none` e 22 px (28 px no início/fim). Testado em 320, 360, 390 e 1280 px, tema claro e escuro, 5 linhas (48 verificações). |
| 1.18 | ✅ 🟡 | `src/screens/Bus.jsx` | **Texto da lotação contradiz o medidor cheio.** Com "Cheio" (agora 5/5) a nota abaixo do medidor diz "Ainda há espaço para ficar em pé". *(achado na v0.2.9; não corrigido)* | **✅ v0.2.33:** texto de "Cheio" em `Bus.jsx` trocado para "Ônibus cheio: assentos ocupados e pouco espaço em pé"; os de Moderado e Vazio já eram coerentes. Testado nos 3 níveis (nota x medidor 5/5, 3/5 e 1/5).
| 1.19 | ✅ 🟠 | `src/lib/occupancy.js`, `src/screens/Bus.jsx` | **Contagem de lotação confusa.** Os botões mostravam "N pessoas" para a quantidade de *relatos* de cada opção (ex.: "Cheio 1 pessoa", "Vazio 19 pessoas") e o status era a opção mais votada, então a tela parecia contraditória ("Cheio com 1 pessoa e Vazio com 22"). *(apontado pelo usuário na v0.2.9)* **✅ Corrigido na v0.2.10:** cada linha tem um número estimado de pessoas a bordo (capacidade 70) e o status vem só dele: Vazio 0 a 15, Moderado 16 a 40, Cheio 41 a 70. Os botões passam a dizer "relatos", a tela mostra "Cerca de N pessoas a bordo (de 70)" com as faixas e, depois de votar, "Seu relato: ...". O relato do usuário puxa a estimativa para o meio da faixa escolhida, com o peso de mais um relato (numa linha com muitos relatos quase não muda o status). Os números de pessoas das linhas de exemplo são inventados (201: 58, 307: 9, 412: 27, 518: 31, 623: 12). Testado nas faixas-limite (0, 15, 16, 40, 41, 70) e nas 5 linhas. **Atualização v0.2.11 (1.20):** as faixas e o status por pessoas a bordo continuam valendo; os botões de relato e o campo `people`/`counts` foram substituídos pelo fluxo "Entrei no ônibus" e por `seated`/`standing`. |
| 1.20 | ✅ 🟠 | `src/screens/Bus.jsx`, `src/lib/DataContext.jsx`, `src/lib/occupancy.js` | **Reportar lotação reformulado (pedido do usuário, v0.2.10).** Os botões Vazio/Moderado/Cheio ainda confundiam. **✅ Feito na v0.2.11:** o passageiro toca em **Entrei no ônibus**, escolhe **Sentado(a)** ou **Em pé** e, no mesmo lugar, recebe um aviso com a lotação atual da linha (status, pessoas a bordo, sentadas e em pé). Pode mudar de lugar ou tocar em **Desembarquei**. Uma viagem por vez (entrar em outra linha encerra a anterior; termina sozinha em 3 h). O foco do teclado acompanha cada passo e o aviso é uma região `role="status"`. Cada linha de exemplo agora tem `seated` e `standing` (os antigos `counts` e `people` saíram). O formato antigo salvo em `painel:relatos:<id>` (votos) é ignorado. "Notificação" aqui é um aviso dentro do app; notificação do sistema (push) exigiria backend. Testado com 24 verificações (passos, foco, aviso, mudar de lugar, trocar de linha, recarregar, dados inválidos e expiração com relógio simulado). |
| 1.21 | ✅ 🟡 | `src/screens/Bus.jsx` | **Redirecionamento errado ao sair da tela da linha** (achado na v0.2.11, existia desde a migração, v0.2.6). Em certas situações, ao ir da tela da linha para `#inicio`, o componente renderizava uma última vez com o novo endereço, não achava a linha e mandava para `#linhas`. **✅ Corrigido na v0.2.11:** o redirecionamento só vale enquanto a rota ainda é `#linha`. |
| 1.22 | ✅ 🟡 | `src/styles/style.css` | **Botão × da busca do mapa sai da barra em telas estreitas.** Em 320 px (e 280 px) o campo de texto tem largura mínima maior que a barra e empurra o × para fora da barra e da tela (cortado na borda direita, difícil de tocar). Em 360 px ou mais está certo. Causa provável: `.floating-search-bar input` é `flex: 1` sem `min-width: 0`. *(achado na varredura v0.2.19; reproduzido: × termina em 327 px com barra até 304 px)* | **✅ v0.2.34:** `.floating-search-bar input` ganhou `min-width: 0` e `.back-btn`/`.clear-btn` `flex: none`; de quebra os dois botões passaram a ter `min-width/min-height: 32px` (o × media 13,5×21 px). Testado (112 verificações: 280 a 1280 px, claro e escuro: × e seta dentro da barra, campo sem invadir, sem rolagem horizontal) e conferido em imagem a 320 px.
| 1.23 | ✅ 🟠 | `src/App.jsx`, `src/main.jsx` | **Sem tela de erro: qualquer exceção ao desenhar deixa a página em branco.** Reproduzido com sessão cujo `name` não é texto (`e.name.split is not a function`): a tela fica vazia, sem aviso nem botão para voltar, e o usuário só resolve limpando os dados do site. Falta um *Error Boundary* com mensagem e botão "Recarregar" / "Sair". *(varredura v0.2.19)* **✅ Corrigido na v0.2.20:** novo `src/components/ErrorBoundary.jsx`, usado em `src/main.jsx`, mostra "Algo deu errado" com Recarregar e Sair da conta (usa só `auth.js`, sem depender de contextos). Testado com 24 verificações (320/390/1280 px, tema claro e escuro). |
| 1.24 | ✅ 🟡 | `src/lib/auth.js` | **Sessão guardada não é validada.** `currentUser()` aceita qualquer JSON: texto, lista, objeto sem `id`, ou conta que não existe mais no cadastro entram no app ("Bom dia, usuário!"; "Bom dia, Fantasma!"). Sem `id`, os dados do usuário vão para chaves terminadas em `:undefined`. Deve exigir `{id, name, email}` em texto e a conta existir em `painel:usuarios`. (Relacionado ao 3.1, mas é correção local e barata.) *(varredura v0.2.19)* **✅ v0.2.27:** o usuário só é aceito com `id` e `e-mail` em texto; a sessão vem do Supabase e a existência da conta é conferida no servidor em segundo plano (conta apagada = sessão descartada; sem internet não desloga). Testado com armazenamento corrompido e conta removida. |
| 1.25 | ✅ 🟡 | `src/lib/AuthContext.jsx` | **Sair ou entrar em uma aba não vale para as outras.** Com "Manter conectado", ao sair na aba A a aba B continua logada e usável (não há ouvinte do evento `storage`). *(varredura v0.2.19; reproduzido)* **✅ v0.2.27:** o supabase-js avisa as outras abas; sair na aba A desloga a B e entrar na A abre o app na B (testado). Vale para "Manter conectado"; sem ele a sessão é por aba, de propósito. |
| 1.27 | ✅ 🟡 | `src/styles/style.css`, `src/screens/MapScreen.jsx` | **Cartão da linha buscada no mapa ficava largo demais e coberto pelos botões.** Ocupava a tela toda (mais larga que a barra de busca), o nome era cortado com "..." e o botão de camadas cobria o "Detalhes". **✅ v0.2.29:** mesma largura e posição da barra de busca em celular, tablet, desktop e celular deitado; o nome quebra em quantas linhas precisar; os botões flutuantes descem conforme a altura do cartão. Testado em 8 tamanhos de tela, tema claro e escuro (32 verificações). *(relato do usuário, 25/12/2026)* |
| 1.26 | ✅ 🟡 | `src/styles/style.css` | **Alvos de toque pequenos** (WCAG 2.5.8 pede ao menos 24×24 px; o ideal para celular é 44): "Ver todos" 62×16, voltar do mapa 16×21, limpar busca 14×21, voltar das Linhas 25×32, favoritar 22×24, filtros 29 px de altura, foto do perfil 30×30. *(varredura v0.2.19)* | **✅ v0.2.35:** alvos de toque ampliados: "Ver todos" 32 px de altura, voltar das Linhas 40×40, favoritar 32×32, filtros 40 px, "Detalhes" do cartão da linha 32 px, campo da busca do mapa com a altura da barra (54 px), link de política no login com área maior; voltar/× do mapa já em 32 px (v0.2.34). Auditoria automática de todos os botões, links e campos em 11 telas: nada abaixo de 24 px, exceto o e-mail dentro de um parágrafo (link no texto é isento).

## 2. Código duplicado, morto ou inconsistente

| # | Gravidade | Arquivo | Problema |
|---|-----------|---------|----------|
| 2.1 | ✅ 🟡 (confirmado) | `css/style.css` | `*`, `body`, `.app-container` e `.user-avatar` são declarados mais de uma vez (reset repetido 3×). `.app-container` ganha `overflow: hidden` só na terceira declaração, o que afeta todas as telas. **Varredura v0.2.19:** `body { background-color; min-height: 100dvh }` aparece duas vezes em `style.css` (linhas 8 e 89). | **✅ v0.2.35:** reset (`*`), `body` e `.app-container` aparecem uma vez só (o `overflow: hidden` foi para a única regra); `.user-avatar` unificado. Verificado comparando os estilos computados de 104 telas antes e depois: nenhuma diferença.
| 2.2 | ✅ 🟡 | `js/auth.js` | `Auth.requireLogin()` e `Auth.redirectIfLoggedIn()` são definidas e exportadas, mas nunca usadas (o roteamento é feito em `rotas.js`). **✅ Já resolvido (varredura v0.2.19):** `src/lib/auth.js` não tem mais essas funções; a guarda de rotas fica no `App.jsx`. |
| 2.3 | ✅ 🟡 | vários `js/` | `$`, `el`, `normalize`, `debounce` e `toast()` reimplementados em `linhas.js`, `mapa.js` e `config.js` (toasts com ids, posições e tempos diferentes). | **✅ v0.2.37 (resolvido pela migração para React, conferido no código):** `normalize` existe uma vez (`src/lib/text.js`); os toasts vêm de um só `ToastContext` (`showToast`); `$` e `debounce` não existem mais; o único `el` (`MapScreen.jsx`) é um auxiliar local dos popups do Leaflet, sem cópia em outro arquivo. |
| 2.4 | ✅ 🟡 | `js/linhas.js` | Existem **dois roteadores**: `route()` em `linhas.js` (alterna Home/Linhas) e `rotas.js` (alterna as demais telas). Ambos ouvem `hashchange` e a ordem de registro dos scripts importa. **✅ Já resolvido pela migração (v0.2.6):** um só roteador (`src/lib/router.js`). |
| 2.5 | ✅ 🟡 | `js/linhas.js` | O botão de logout (`#logout-btn`, tela Configurações) é tratado em `linhas.js`, fora do arquivo/responsabilidade correta. **✅ Já resolvido pela migração (v0.2.6):** o botão Sair está em `Config.jsx`. |
| 2.6 | 🟡 | `js/linhas.js`, `js/mapa.js` | Dados de linhas (`BUSES`) e paradas (`STOPS`) ficam em arquivos separados, ligados só por strings de id (`stop`, `lines`); fácil de dessincronizar. |
| 2.7 | 🟡 (confirmado) | `js/linhas.js` | `formatTime` e `formatEta` fazem quase a mesma coisa. **Varredura v0.2.19:** `formatTime` (`BusItem.jsx`) e `formatEta` (`Bus.jsx`) continuam duplicadas. |
| 2.8 | 🟡 | todos | Prefixo legado `painel:` em chaves de storage e no evento `painel:route`, apesar de o app se chamar Empty-Bus. |
| 2.9 | 🟡 | cabeçalhos | Comentário de `linhas.js` cita "Próximos ônibus (#)", mas a rota real é `#inicio`; o de `mapa.js` não cita `?parada=`. |
| 2.10 | ✅ 🟡 | `css/style.css` | `z-index: 10` dos controles do mapa é inútil (abaixo dos painéis do Leaflet) e é sobrescrito por JS (`1000`). Deveria estar no CSS. | **✅ v0.2.35:** `z-index: 1000` agora está no CSS (barra de busca, botões flutuantes, cartão da linha e painel); removidos o `z-index: 10` inútil e os estilos inline que o sobrescreviam.
| 2.11 | ✅ 🟡 | `js/mapa.js` | Estilos inline extensos (`cssText`) para painel, linhas e popup em vez de classes no CSS. | **✅ v0.2.35:** estilos do painel (`.sheet-list`, `.sheet-row`, `.sheet-msg`), do mapa e do botão do popup (`.popup-btn`) movidos de estilos inline/`cssText` para o CSS. Restam inline só as cores dinâmicas (cor da linha, ida/volta).
| 2.12 | ✅ 🟡 | `index.html` | Ids genéricos no sprite SVG (`user`, `out`, `info`, `back`, `star`, `help`...) podem colidir com outros ids. | **✅ v0.2.44:** ids do sprite com o prefixo `ic-`. |

## 3. Segurança

Observação: a tabela nasceu quando o app não tinha servidor. Desde a v0.2.27 as contas e os dados ficam no Supabase, com regras de acesso por usuário (RLS); cada linha abaixo diz o que ainda vale. O modelo de ameaças está em `THREAT-MODEL.md` (rascunho).

| # | Gravidade | Arquivo | Problema |
|---|-----------|---------|----------|
| 3.1 | ✅ 🔴 | `src/lib/auth.js` | **Autenticação só no navegador.** *Andamento: entrega 1/4 (v0.2.26) criou o banco e as regras de acesso; **entrega 2/4 (v0.2.27) trocou o login local pelo Supabase Auth** (a sessão agora é validada pelo servidor e o navegador não guarda mais hash de senha). **Entrega 3/4 (v0.2.28):** linhas favoritas, paradas favoritas, viagem atual e foto de perfil ficam na conta (RLS: cada usuário só acessa o que é seu). **Entrega 4/4 (v0.2.29):** política de privacidade, exportar meus dados, excluir minha conta (senha de confirmação; foto removida pelo Storage e conta apagada pela função `delete_my_account`) e limpeza das cópias locais. Item concluído.* Limites que seguem valendo: o token da sessão fica no `localStorage` (não é cookie HttpOnly; a CSP reduz o risco de roubo por script); o login precisa de internet; o texto da política deve ser revisado por quem responde pelo projeto antes de uso público. Problema original: usuários, hashes e sessão ficavam em `localStorage`/`sessionStorage`; qualquer pessoa podia editar a sessão no DevTools e entrar como qualquer usuário, ou ler/copiar hash e salt. |
| 3.2 | 🟠 (parcial) | `src/lib/auth.js` | Sessão sem expiração; sem limite de tentativas ou bloqueio no login. **v0.2.27 (parcial):** o limite de tentativas e de envio de e-mails passa a ser do servidor (Supabase) e o app mostra a mensagem "Muitas tentativas"; o token de acesso vale 1 h e é renovado. Sem expiração absoluta da sessão (recurso de plano pago do Supabase) e sem bloqueio de conta por tentativas. |
| 3.3 | ✅ 🟠 | `js/linhas.js` | **XSS latente em `renderBus()`:** monta HTML com `innerHTML` interpolando `bus.name`, `bus.via`, `bus.color` e `bus.line`. Hoje os dados são constantes locais, mas ao trocar `BUSES` por uma API isso vira injeção de HTML/JS. Usar `textContent`/`el()`. **✅ Já resolvido pela migração (v0.2.6):** o React escapa todo texto; não há mais `innerHTML` com dados (os popups do mapa usam `textContent`). Testado com `<img onerror>` em `#mapa?q=`. |
| 3.4 | 🟠 (parcial) | `index.html` | Scripts e estilos de CDN (Font Awesome 6.4.0, Leaflet 1.9.4) e Google Fonts **sem SRI** (`integrity`) e sem `crossorigin`. **Varredura v0.2.19:** Font Awesome e Leaflet agora vêm do npm (sem CDN). Resta só a fonte Inter do Google Fonts, que não aceita SRI. |
| 3.5 | 🟡 (parcial) | `src/lib/auth.js` | Cadastro revela se o e-mail já existe (esperado em app comum, mas permite enumeração). Política de senha fraca (8 caracteres, letra + número). **v0.2.27:** ✅ o cadastro responde igual para e-mail novo e já existente (mesmo aviso de confirmação) e o login e a recuperação de senha também não revelam se a conta existe. Resta a política de senha: o app exige 8 caracteres com letra e número, mas o servidor aceita o mínimo configurado no painel (defina 8 e "letras e números" em Authentication > Sign In / Providers > Email). **v0.2.47:** nada a mudar no código; falta conferir o painel. |
| 3.6 | ✅ 🟡 | `vercel.json`, `index.html` | Sem Content-Security-Policy. **✅ Corrigido na v0.2.24** (veja S1, seção 8). |
| 3.8 | 🟠 (obrigatório antes de abrir ao público) | `supabase/migrations/20261225100000_excluir_conta.sql` | **Excluir conta só confere a senha no navegador.** A função `delete_my_account` aceita qualquer sessão válida: quem roubar o token pode apagar a conta chamando a API direto, sem a senha. *(achado na auditoria de segurança da v0.2.36; decisão do usuário: fazer a migração no final, antes de qualquer abertura em produção)* | **A fazer:** nova migração que só permite a exclusão se o login for recente (por exemplo, `iat` do token nos últimos 5 minutos, com o app fazendo `signInWithPassword` logo antes) e item no roteiro de produção. **v0.2.47:** migração `20261230100000_excluir_conta_login_recente.sql` escrita e testada no Postgres local (exige senha digitada há menos de 5 minutos, pelo campo `amr` do token; o `iat` sugerido antes se renova sozinho). **Falta rodar no `emptybus-dev` e testar.** Limite: um token roubado até 5 minutos depois do login ainda passa. |
| 3.7 | ✅ 🟡 | `js/config.js` | Foto do perfil aceita qualquer `image/*` (inclui SVG), sem limite de tamanho antes da leitura. **✅ v0.2.47:** só JPG, PNG ou WebP, até 15 MB. |

## 4. Mapa, licenças e ambiente

| # | Gravidade | Arquivo | Problema |
|---|-----------|---------|----------|
| 4.1 | 🟠 | `js/mapa.js` | **Abrir via `file:///` quebra o mapa:** os tiles do OpenStreetMap exigem `Referer`, que `file://` não envia (tiles podem vir bloqueados). Também limita geolocalização e armazenamento. Rodar com servidor local (`localhost`). |
| 4.2 | 🟠 | `js/mapa.js` | Servidor público `tile.openstreetmap.org` é proibido para uso em produção/volume pela política de tiles. Usar provedor próprio ou pago. **v0.2.47 (parcial):** endereço sem subdomínios, como a política pede, e provedor trocável por variável (`src/lib/tiles.js`). A política atual não proíbe produção, mas não garante o serviço e desaconselha uso comercial sem alternativa. **Decisão do dono:** manter ou contratar um provedor antes de ter público grande. |
| 4.3 | 🟠 | `js/mapa.js` | Camada de satélite usa o endpoint público da Esri/ArcGIS sem chave; verificar termos de uso. **v0.2.47 (parcial):** satélite trocável ou desligável (`VITE_SATELLITE_URL=off`). Os termos da Esri para uso sem chave **não foram confirmados**. **Decisão do dono.** |
| 4.4 | ✅ 🟡 | `js/mapa.js` | Atribuição escrita `&copy; OpenStreetMap` sem link e sem "contributors" (o padrão pede link para o copyright). | **✅ v0.2.45:** "© colaboradores do OpenStreetMap" com link, no mapa e no planejador. |
| 4.5 | ✅ 🟡 | `css/style.css` | `min-height: 100dvh` sem fallback `vh` para navegadores antigos. | **✅ v0.2.35:** `min-height`/`height`/`max-height` com `100dvh` agora têm antes uma linha com `100vh` de reserva.
| 4.6 | ✅ 🟡 | `index.html` | Sem favicon (gera 404 no console) e sem `theme-color`. **Varredura v0.2.19:** continua sem favicon (não há pasta `public/`) e sem `theme-color`. | **✅ v0.2.45:** `favicon.svg`, `favicon.ico` e `theme-color` que acompanha o tema. |
| 4.7 | ✅ 🟡 | `index.html` | Pesos 500 usados no CSS (`.bd-tag`, `.bd-count`), mas a fonte Inter só carrega 400/600/700. | **✅ v0.2.35:** a fonte Inter passa a carregar também o peso 500 (`wght@400;500;600;700`).

## 5. Acessibilidade

| # | Gravidade | Arquivo | Problema |
|---|-----------|---------|----------|
| 5.1 | ✅ 🔴 | `css/style.css` | **Foco invisível em áreas brancas:** `:focus-visible` usa outline branco, que some sobre o cartão branco do login (abas, mostrar senha, botão Entrar) e é pouco visível sobre o mapa. **✅ Corrigido na v0.2.1:** o contorno usa a variável `--focus` (branco sobre o roxo, roxo escuro no cartão do login, no mapa e nos botões flutuantes; lilás no modo escuro). Também corrigido: o campo de busca do mapa não tinha nenhum indicador de foco e agora a barra toda ganha contorno. Contraste medido ao percorrer as telas com Tab: 3:1 ou mais em todos os elementos. |
| 5.2 | ✅ 🟠 | `index.html` (mapa) | Botões só com ícone sem nome acessível: localizar, camadas e limpar busca. O campo de busca do mapa e o link voltar também não têm `aria-label`. **✅ Já resolvido (varredura v0.2.19):** auditoria nas 7 telas em 3 larguras não achou botão, link ou campo sem nome acessível. |
| 5.3 | ✅ 🟠 | `js/linhas.js` | Card com `role="link"` contém um `<button>` de favoritar (interativo dentro de interativo), e o `aria-label` do card sobrescreve o conteúdo, escondendo o botão do leitor de tela. O texto "3 min ›" também é lido de forma estranha. **Varredura v0.2.19:** continua; na tela Linhas há 5 botões de favoritar dentro do cartão `role="link"`. | **✅ v0.2.31:** `BusItem.jsx` agora é um `div` comum com um `<a href>` no nome da linha (a área do link cobre o cartão por `::after`) e o botão de favoritar como irmão do link, sem `role="link"` nem `aria-label` por cima; o nome do link traz "Linha N: …" e a seta "›" é `aria-hidden`. O contorno de foco envolve o cartão todo. Testado (54 verificações: 320/390/1280 px, claro e escuro) e conferido em imagem.
| 5.4 | ✅ 🟠 | `js/mapa.js` | Alça do bottom sheet (`.drag-handle`) é um `div` clicável sem teclado/role; não há arrastar de fato. Botões Favoritos/Paradas sem `aria-pressed`. **Varredura v0.2.19:** a alça do painel do mapa ainda é um `div` com clique, sem papel nem teclado. | **✅ v0.2.32:** a alça virou `<button id="sheet-fechar" aria-label="Fechar painel">` (desabilitado quando não há painel aberto, alvo de 25 px de altura por toda a largura, com a barrinha desenhada por `::before`); Esc fecha o painel; Favoritas e Paradas têm `aria-pressed`. "Arrastar de verdade" não foi implementado (não é necessário: o painel abre e fecha pelos botões). Testado (72 verificações: 320/390/1280/844×390, claro e escuro) e conferido em imagem.
| 5.5 | ✅ 🟡 | `js/login.js` | Abas sem navegação por setas (padrão ARIA tabs). | **✅ v0.2.42:** abas de login navegáveis por setas, Home e End. |
| 5.6 | ✅ 🟡 | `js/rotas.js` | Troca de tela não move o foco nem anuncia a nova tela. | **✅ v0.2.42:** ao trocar de tela o foco vai para o título dela (sem roubar o foco de quem está digitando). |
| 5.7 | ✅ 🟡 (ampliado) | `css/style.css` | Contraste estimado abaixo de 4.5:1: `.see-all` (#5cf1ff sobre #9900FF, ~4:1) e título `.cf-hd h2` (#1b0b33 sobre #9900FF, ~3,4:1); `.bus-item.dark` com texto pequeno fica no limite. **Medido na varredura v0.2.19 (tema claro):** `.see-all` "Ver todos" 4,08:1; título `h2` de Configurações/Perfil/Reportar 3,33:1; selo da linha 623 (branco sobre a cor da linha) 3,28:1, também no tema escuro; textos pequenos dos cartões escuros do Início (nome, direção, "A bordo", tempo) 4,46:1, quase no limite. O tema escuro passou nas demais telas. | **✅ v0.2.35:** "Ver todos" `#b8faff` (4,8:1), título e ícones do cabeçalho de Configurações/Perfil/Reportar/Privacidade/Planejar em branco sobre o roxo (5,5:1; antes 3,3:1) e cartões escuros do Início com fundo `rgba(255,255,255,.14)` (texto branco 4,8:1; antes 4,47:1). Selos de linha: todas as cores de empresa já dão 4,8:1 ou mais com texto branco (conferido), então o 3,28:1 da linha 623 não ocorre mais.
| 5.8 | ✅ 🟡 (confirmado) | `index.html` | Ícones Font Awesome (`<i>`) decorativos sem `aria-hidden="true"`. **Varredura v0.2.19:** 3 a 12 ícones `<i>` por tela ainda sem `aria-hidden="true"`. | **✅ v0.2.42:** todos os ícones decorativos têm `aria-hidden="true"`. |
| 5.9 | ✅ 🟡 | `js/mapa.js` | **Marcador no limite da tela.** Em telas baixas um marcador de parada pode ficar no limite inferior ou fora da área visível (ex.: Boa Viagem em 390×800 px, y ≈ 790); ao tabular até ele o foco não aparece na tela. *(achado na v0.2.1)* | **✅ v0.2.35 (resolvido pelo desenho atual):** os marcadores de parada têm `keyboard: false`, então não entram na ordem do Tab (testado em 4 tamanhos de tela); as paradas se alcançam pelo painel Favoritas/Paradas. O único marcador focável (endereço buscado) é centralizado pelo mapa e fica visível e sem nada por cima (testado em 4 tamanhos).
| 5.10 | ✅ 🟡 | `src/screens/*.jsx` | **Títulos e regiões da página inconsistentes.** `#mapa` não tem `<h1>` nem `<main>`; `#inicio` e `#linhas` não têm `<main>`; Configurações, Perfil e Reportar usam `<h2>` como título principal e não têm `<h1>`. Atrapalha a navegação por leitor de tela. *(varredura v0.2.19)* | **✅ v0.2.42:** cada tela tem um `<h1>`, uma região `<main>` e níveis de título sem saltos. |

## 6. Funcionalidades incompletas (placeholders)

- Configurações: **Notificações**, **Ajuda**, **Fale conosco** só mostram toast "em breve" (para contato já existe **Reportar um problema**, que abre um e-mail, desde a v0.2.3); **Idioma** só informa que existe PT-BR.
- Perfil: botão de notificações mostra sempre "Você não tem novas notificações"; e-mail não pode ser alterado; não há troca de senha dentro do app (só "Esqueci minha senha"). A exclusão de conta existe desde a v0.2.29.
- Mapa: o trajeto e as paradas da linha são reais (desde a v0.2.21), mas não há posição dos ônibus em tempo real nem rota de deslocamento do usuário.
- Linhas, paradas, itinerários e horários são **reais** (GTFS); a **lotação é simulada** e a espera é estimada pelos horários (não há tempo real). A viagem de cada usuário fica na conta (v0.2.28), mas os relatos ainda não alimentam a lotação mostrada para os outros.
- A foto do perfil não aparece na Home (o avatar do topo é sempre o ícone).

## 6B. Itens verificados sem problema (revisão inicial, v0.2.1)

- Sintaxe de todos os `.js` (`node --check`).
- Nenhum `id` duplicado no HTML; os ids usados no JS existem (exceto os criados dinamicamente: `bd-fav`, `toast`, `cf-toast`).
- Ordem de carregamento preservada: `auth` → Leaflet → `login` → `linhas` → `mapa` → `config` → `rotas`.
- Classes `badge-201/307/412` são usadas dinamicamente (`badge-${bus.line}`), não são código morto.
- Popups do mapa usam `textContent` (sem XSS); senhas são derivadas com PBKDF2 + salt.

## 7. Sugestões de melhoria

A 7.1 foi autorizada em 21/12/2026 (passos 1 a 3 na v0.2.21; 4 e 5 na v0.2.22). O que não estiver marcado aqui continua aguardando autorização.

### 7.1 Dados reais de linhas e paradas (GTFS do Grande Recife)

Análise dos arquivos `routes.txt` (400 linhas) e `stops.txt` (7.245 paradas), feita na v0.2.20. Fonte: feed GTFS do Grande Recife (https://mobilitydatabase.org/feeds/gtfs/mdb-3704/map).

**Coerência dos arquivos**
- `routes.txt`: sem `route_id` repetido; 395 ônibus (`route_type` 3), 3 linhas de metrô (1) e 2 de VLT (0). Em ônibus, `route_id` = número da linha. Metrô e VLT têm id em texto (`METRO_SUL`) e `route_url` vazio.
- `stops.txt`: sem `stop_id` repetido, sem coordenada vazia, sem erro de acentuação. 7.215 paradas (tipo 0) e 30 estações/terminais (tipo 1: 26 terminais "Ti" e 4 estações de metrô). Só 262 têm `parent_station`.
- **93% das paradas não têm nome** (6.731 de 7.245: `stop_name` é só o código, ex.: `010001`). Só 484 paradas comuns + os 30 terminais têm nome de verdade.
- 454 nomes terminam com " - <código>" (ex.: `Ti Joana Bezerra - 180002`); 19 têm espaço sobrando; 280 usam a sigla "Ti" (terminal integrado); caixa estranha ("Da", "De", "Cde.").
- 102 paradas ficam fora da região que o app usa (latitude abaixo de −8,40: Cabo, Ipojuca, Suape); a área toda vai de −8,56 a −7,73 de latitude. A busca de endereço do app (viewbox −7,90 a −8,30) deixaria de fora Igarassu e Itamaracá.
- 4 pares de paradas com a mesma coordenada.

**Coerência com o app atual**
- Dos 5 números de linha do mock, **307 e 518 não existem** no GTFS. **201**, **412** e **623** existem, mas com outro nome: 201 é "Moreno / Ti Jaboatão" (o app diz "Terminal Central"), 412 é "Ti Santa Luzia / Ti Getúlio Vargas" (app: "Boa Vista") e 623 é "Vasco Da Gama (João De Barros)" (app: "Boa Viagem").
- Das 6 paradas do mock, só "Joana Bezerra" e "Derby" têm correspondente real ("Ti Joana Bezerra" 180002, a cerca de 700 m da coordenada do mock; "Estação Derby"). "Terminal Central", "Boa Vista" e "Marco Zero" não existem com esses nomes.
- O app usa `via` (pontos do itinerário), tempo de espera e lotação: **nada disso existe nos dois arquivos**. Faltam `trips.txt`, `stop_times.txt`, `shapes.txt` e `calendar.txt`; sem eles não dá para dizer quais paradas pertencem a cada linha, nem montar itinerário, horários ou o trajeto no mapa.
- Não há tempo real (GTFS-realtime): a espera e a lotação continuariam simuladas.

**Sugestões**
✅ 1. Trocar `BUSES` pelas 395 linhas reais (número + nome), mantendo espera e lotação simuladas e marcadas como tal. Busca por número ou nome continua funcionando; a lista da tela Linhas precisa de paginação ou busca obrigatória (400 cartões).
✅ 2. Trocar `STOPS` pelos 30 terminais/estações e pelas 484 paradas com nome (cerca de 60 KB), com os nomes limpos (sem " - código", com "Ti" escrito como "Terminal Integrado"). As 6.731 sem nome só entram se houver agrupamento de marcadores (clustering) e um nome de fallback ("Parada 010001").
✅ 3. Gerar os dados por um script que roda uma vez (sem backend): lê o GTFS e grava JSON em `src/data/`. O app continua estático.
✅ 4. Para itinerário e paradas por linha: anexar `trips.txt`, `stop_times.txt` e `shapes.txt` (o feed completo da Mobility Database); o script reduz esses arquivos a "linha → lista de paradas" e ao traçado.
✅ 5. Usar `stop_url` / `route_url` (só `route_url`; `stop_url` não foi incluído) para um link "Ver no site oficial" (virtual.granderecife.pe.gov.br).
6. Conferir a licença do feed na Mobility Database e dar crédito ao Grande Recife Consórcio de Transporte na tela Sobre/atribuição. ✅ crédito feito (v0.2.22); ⏳ a licença do feed ainda não foi conferida.
⏳ 7. Ampliar o viewbox da busca de endereço (Nominatim) para cobrir Igarassu, Itamaracá, Cabo e Ipojuca.

**Status da 7.1 (v0.2.21)**: ✅ passos 1 (400 linhas reais, lista paginada e busca), 2 (itinerário Ida/Volta real) e 3 (482 terminais/paradas com nome + pontos das sem nome a partir do zoom 15 + trajeto da linha no mapa). Dados gerados por `scripts/reduzir_gtfs.py` a partir do feed v2026.12.14 (1,6 MB, 325 KB comprimidos, carregados sob demanda). Limites conhecidos: 6.3 mil paradas não têm nome no feed e aparecem como "Parada <código>"; as linhas 307 e 518 do mock não existem mais (favoritos e viagens antigas dessas linhas são ignorados). Sugestão 7 (viewbox do Nominatim) não autorizada.

**Status da 7.1 (v0.2.22)**: ✅ passo 4 (quadro de horários por tipo de dia e sentido; espera estimada pelo horário real, "Volta HH:MM" fora do serviço) e ✅ passo 5 (link "Ver no site oficial" por linha, crédito ao Grande Recife Consórcio de Transporte Metropolitano e ao OpenStreetMap em Configurações > Dados e créditos). Limites: o feed só traz a 1ª e a última saída e o número de viagens (a espera é estimada pelo intervalo médio, não é o horário exato de cada ônibus); feriados usam o horário de dia útil/domingo conforme o dia da semana; `stop_url` das paradas não foi incluído. Corrigido junto: na v0.2.21 a tela da linha em desktop (≥ 900 px) deixava as abas Ida/Volta e o botão das paradas sem nome fora do bloco do itinerário.

### 7.3 Planeje sua viagem (v0.2.30) — entregue; sugestões que aguardam autorização

Pedido do usuário: informar partida e chegada e receber as opções de ônibus, metrô e trecho a pé. Entregue na v0.2.30 (decisões: rota a pé pelas ruas com serviço externo, até 1 baldeação, endereço ou parada, sair agora/às/chegar até). Limites conhecidos: o feed não tem horário por parada nem tempo real, então tempos e esperas são estimativas; o traçado do ônibus no mapa liga as paradas do itinerário em linha reta; o serviço público de rotas a pé não tem garantia de disponibilidade (há fallback em linha reta). **Testar no Vercel**: Nominatim e `routing.openstreetmap.de` (o sandbox não alcança esses sites).

| # | Sugestão |
|---|----------|
| 1 | Usar a localização do aparelho como partida e escolher o ponto tocando no mapa. |
| 2 | Traçar o ônibus pelo desenho real da linha (`trajetos.json`) em vez de ligar as paradas. **✅ Feito na v0.2.42 (A-25).** |
| 3 | Aceitar 2 baldeações. |
| 4 | Lembrar as últimas viagens buscadas (na conta). |
| 5 | Serviço próprio de rota a pé (ou contratado) antes de abrir ao público. |

### 7.4 Nomes de parada por rua e sentido (v0.2.36) — entregue; falta gerar o arquivo

Pedido do usuário: nome novo para todas as paradas, baseado na rua e no sentido, com os dados originais preservados e ocultos. Decisões: o usuário roda o script (a ferramenta de desenvolvimento não alcança o OpenStreetMap); sentido em ponto cardeal; numeração sempre presente; nome novo em todo o app. Detalhes no README, seção "Nomes de parada".

| # | Sugestão |
|---|----------|
| 1 | Conferir uma amostra do arquivo gerado (ruas erradas perto de cruzamentos, sentido invertido) e ajustar as regras do script. |
| 2 | Nomear também terminais e estações (`--renomear-terminais`), se o usuário preferir. |
| 3 | Trocar o ponto cardeal por "sentido bairro/destino" quando houver destino claro. |
| 4 | Guardar a numeração em arquivo fixo para não mudar quando o GTFS for atualizado. |

### 7.2 Sugestões de melhoria (backend) — aguardam autorização

| # | Sugestão |
|---|----------|
| 1 | Atualizar favoritos e viagem quando a aba volta ao primeiro plano (hoje a conta é lida ao abrir cada tela; mudanças feitas em outro aparelho aparecem ao recarregar). |
| 2 | Contar os relatos de todos os passageiros na lotação das linhas (hoje o número de pessoas a bordo é simulado, mais a viagem do próprio usuário). Precisa de nova tabela, agregação segura e proteção contra abuso. |
| 3 | Importar os dados de contas locais antigas (até a v0.2.26): hoje não são importados, porque as contas locais deixaram de existir. |
| 4 | Remover a foto de perfil (hoje só dá para trocar). |

## 8. Auditoria da v0.2.22 (horários GTFS)

Feita em 23/12/2026 (somente leitura) e complementada na v0.2.25. F1 a F9 corrigidos na **v0.2.23**; S1 corrigido na v0.2.24; S2 e S3 corrigidos na v0.2.25.

| # | Gravidade | Problema | Situação |
|---|---|---|---|
| F1 | 🔴 alta | Feriados ignorados: o feed tem exceções em 24/12, 25/12, 31/12 e 01/01 (cerca de 60 mil viagens removidas e 20 a 28 mil adicionadas por data) e o app usava o dia da semana. | ✅ v0.2.23: `scripts/reduzir_gtfs.py` lê `calendar_dates.txt` e grava `resumo.calendario` (data → grupo) e `sentido.especiais`; a tela mostra a linha "Hoje: horário especial" e a espera usa essa janela. Data com exceção em que a linha não roda: "Sem serviço hoje". |
| F2 | 🟠 média | Serviços fora da vigência entravam nos horários (941 viagens; linhas 1906, 191 e 195 sem serviço vigente). | ✅ O script só usa serviços vigentes na data de referência (`--data`). 1906, 191 e 195 ficam sem horário (F6). |
| F3 | 🟠 média | Feed desatualizado sem aviso. | ✅ `resumo.gerado_em` e `feed_fim`; aviso na tela da linha e em Configurações quando o feed venceu ou os dados têm mais de 60 dias. |
| F4 | 🟠 média | Hora e dia usavam o fuso do aparelho (Tóquio mostrava "Chegando" onde Recife mostrava 7 min). | ✅ `Intl.DateTimeFormat` com `America/Recife` em todo cálculo (`src/lib/schedule.js`). Testado com o aparelho em Recife, Tóquio e Lisboa: mesma tela. |
| F5 | 🟠 média | Um dado corrompido derrubava o app inteiro (exceção no `useMemo`). | ✅ `cleanSentidos` descarta janelas inválidas ao montar as linhas e o cálculo de cada linha tem `try/catch` (`DataContext.jsx`). Testado com 10 tipos de dado corrompido. |
| F6 | 🟠 média | Linha sem horário aparecia como "Fora do horário". | ✅ "Sem horário" na lista e no cartão, e mensagem na seção Horários. Caso real: 1906, 191 e 195. |
| F7 | 🟡 baixa | Espera "exata" inventada com saídas muito espaçadas (ex.: "76 min" na 362); não dizia que era do terminal de origem. | ✅ Intervalo maior que 30 min mostra "a cada ~N min", fica fora de "Mais próximos" e vai depois das esperas confiáveis nas listas. Nota explica que a espera é do terminal de origem. |
| F8 | 🟡 baixa | `n = 0` deixava a linha "Chegando" o dia todo. | ✅ Janela com `n` inválido ou menor que 1 é descartada; `n = 1` vira janela pontual. |
| F9 | 🟡 baixa | Ida/Volta vêm de `direction_id`, que não garante ida/volta para o passageiro. | ✅ Cada coluna mostra o destino ("→ Terminal de ..."); a nota explica a origem do rótulo. |
| S1 | ✅ 🟠 média | `vercel.json` sem cabeçalhos de segurança (CSP, `nosniff`, `Referrer-Policy`, `frame-ancestors`). | ✅ **v0.2.24:** `vercel.json` envia CSP (`script-src 'self'` sem inline nem eval; `img-src`, `connect-src`, `font-src` e `style-src` limitados aos domínios usados: OSM, Esri, Nominatim, Google Fonts), `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` e COOP. O script do tema saiu do `index.html` para `public/tema.js`. Testado servindo `dist/` com os mesmos cabeçalhos: 20 verificações de CSP (nenhuma violação nas telas; script inline, código em string, script externo, imagem e `fetch` de domínios não permitidos são bloqueados; o app não aparece em iframe de outra origem) e a suíte completa sem erro. **Limites:** `style-src` mantém `'unsafe-inline'` (atributos `style` do React e do Leaflet); os cabeçalhos reais do Vercel e o Google Fonts verdadeiro só podem ser conferidos no Vercel. |
| S2 | ✅ 🟡 baixa | `bus.url` não é validado em tempo de execução (na v0.2.24, 395 de 395 eram HTTPS do domínio oficial). | ✅ **v0.2.25:** `src/lib/officialUrl.js` valida URL absoluta, protocolo HTTPS, host exato `virtual.granderecife.pe.gov.br`, ausência de credenciais e porta padrão. `src/lib/lines.js` valida ao montar as linhas e `src/screens/Bus.jsx` valida novamente antes de renderizar o link. URL inválida resulta em `null` e o botão não aparece. Mantidos `target="_blank"` e `rel="noopener noreferrer"`. Testes automatizados: 13 casos JavaScript aprovados, incluindo host parecido, subdomínio, HTTP, credenciais (inclusive usuário vazio), porta alternativa, URL relativa e preservação dos 395 links do GTFS atual. |
| S3 | ✅ 🟡 baixa | O script não valida protocolo e domínio de `route_url`. | ✅ **v0.2.25:** `scripts/reduzir_gtfs.py` aplica a mesma política de HTTPS + host exato; rejeita credenciais, portas alternativas, espaços, URLs relativas e hosts semelhantes. `route_url` inválido é gravado como `null`; o resumo registra `links_oficiais_validos` e `links_oficiais_descartados`, e o script avisa quando descarta algum endereço. Testes automatizados: 11 casos Python aprovados. |

Validação S2/S3 na v0.2.25: os testes cobrem a política de URL, mas a conferência do botão no Vercel publicado continua dependendo da publicação e do teste manual. O host permitido é intencionalmente exato; se o Grande Recife mudar o endereço oficial, será necessário atualizar `src/lib/officialUrl.js` e `scripts/reduzir_gtfs.py`.

Limites que continuam: o feed só tem primeira e última saída (a espera nunca é o horário exato); datas especiais futuras além das que o feed já traz usam o horário do dia da semana; é preciso regerar os dados (`scripts/reduzir_gtfs.py`) a cada novo feed, e antes de 27/12/2026 vencem 8 serviços do feed atual (o app só descobre quando os dados forem regerados).

## 9. Auditoria completa (v0.2.37, 27/12/2026)

Somente diagnóstico: nenhum código, versão, configuração ou dependência foi alterado. Versão conferida no `package.json` (0.2.37). A pasta analisada não é um repositório Git (sem branch nem histórico para conferir). Os itens abaixo são **novos**; o que já estava registrado está em "9.3" sem duplicar.

Totais: **0 CRÍTICO**, 7 ALTO (um deles era suspeita; confirmado e corrigido; A-25 veio depois da auditoria, relatado pelo usuário), 8 MÉDIO, 11 BAIXO, 4 MELHORIA. Situação de cada um: ver o plano de lotes (seção 10). Depois da v0.2.47 entraram A-27 a A-38 (4 ALTO, 3 MÉDIO, 5 BAIXO), na seção 11.

### 9.1 Problemas novos

**A-01 · ALTO · dados · ✅ v0.2.38 · comprovado**
- Feito: subtítulo do login trocado.
- Local: `src/screens/Login.jsx` (subtítulo, linha 121).
- Problema: a tela diz "Acompanhe suas linhas em tempo real"; o feed não tem tempo real.
- Verificar: abrir o login.
- Impacto: o passageiro confia em uma informação que não existe.
- Causa: texto do protótipo anterior aos dados reais.
- Solução: trocar por algo como "Horários e itinerários do Grande Recife".
- Teste: nenhuma tela ou documento promete tempo real.

**A-02 · ALTO · dados · ✅ v0.2.38 · comprovado**
- Feito: "lotação simulada" nos cartões, no selo e no título da tela da linha; aviso diz "estimada … (simulada)".
- Local: `src/components/BusItem.jsx`, `src/screens/Main.jsx`, `src/screens/Bus.jsx` (linha 53).
- Problema: a lotação (simulada) aparece em Início, Linhas e Linha sem a palavra "simulada" ("Lotação atual da linha X"). O aviso só está em Configurações.
- Verificar: abrir `#linhas` e uma linha.
- Impacto: o passageiro pode escolher o ônibus por um dado inventado.
- Causa: não há rótulo nos componentes.
- Solução: rótulo curto junto da lotação ("simulada") e trocar "atual" por "estimada".
- Teste: toda exibição de lotação tem o rótulo, em 320 px e no tema escuro.

**A-03 · ALTO · UI · ✅ v0.2.38 · comprovado no navegador**
- Feito: no cartão, horário e lotação ficam numa linha própria abaixo do nome.
- Local: `src/styles/style.css` (`.bus-item`, `.bus-side`, `.bus-time`), tela `#linhas`.
- Problema: em 320 e 360 px os 40 cartões da primeira página passam da tela; o horário e a lotação ficam cortados. Em 375 e 390 px está certo; o Início não é afetado.
- Verificar: abrir `#linhas` em 360 px (borda direita da coluna em ~371 px).
- Impacto: a informação principal some em celulares comuns.
- Causa provável: coluna `1fr` sem largura mínima zero somada a `white-space: nowrap` em "a cada ~71 min". A rolagem não aparece porque o contêiner tem `overflow: hidden`.
- Solução: `minmax(0, 1fr)` na coluna do nome e permitir que o tempo quebre em telas estreitas.
- Teste: em 280, 320, 360 e 390 px nenhum elemento passa da largura (medir por elemento, não pela rolagem).

**A-04 · ALTO · UI · ✅ v0.2.38 · comprovado no navegador**
- Feito: a espera fica numa linha própria no cartão da linha.
- Local: `.bd-card`, `.bd-name`, `.bd-eta` (`style.css`), tela `#linha`.
- Problema: a coluna do nome fica espremida pela espera. Em 320 px a caixa do nome tem 40 px e o texto fica sob "Volta 05:00"/"a cada ~N min"; na METRO_SUL ainda há sobreposição em 360 px.
- Verificar: `#linha?linha=METRO_SUL` em 320 e 360 px.
- Impacto: não dá para ler o nome nem o horário.
- Causa: `.bd-eta` com `nowrap` disputando a mesma linha flex.
- Solução: levar a espera para uma linha própria em telas estreitas.
- Teste: sem sobreposição de 280 a 430 px nas linhas 201, METRO_SUL e nas de espera "a cada".

**A-05 · ALTO · UX · ✅ v0.2.39 · comprovado no navegador**
- Feito: o Voltar da linha leva à tela de onde veio (planejador, mapa, início ou lista); o planejador guarda partida, chegada, horário, opções e a opção aberta enquanto a sessão durar (some ao sair da conta, no dia seguinte ou, só o resultado, depois de 15 min); do mapa, "Detalhes" e Voltar trazem de volta a linha.
- Local: `src/lib/router.js` (`cameFromList`), `src/screens/Planner.jsx`.
- Problema: ao abrir uma linha pelo resultado do planejador (ou por "Detalhes" no mapa), o Voltar da linha leva ao Início; voltando ao planejador, partida, chegada e opções foram perdidas.
- Verificar: planejar uma viagem, tocar em uma linha do passo a passo, tocar em Voltar.
- Impacto: o passageiro refaz a busca inteira para comparar opções.
- Causa: só `#inicio` e `#linhas` são lembrados; o estado do planejador vive na tela.
- Solução: lembrar qualquer tela de origem e guardar a busca enquanto a sessão durar.
- Teste: ir e voltar de planejador e mapa mantém tela, campos e resultados.

**A-06 · ALTO (se confirmado) · dados · ✅ v0.2.40 · SUSPEITA**
- Feito: e-mail confirmado pelo responsável como outlook.com e corrigido em `Report.jsx`, `Privacy.jsx` e README.
- Local: `src/screens/Report.jsx` (linha 16) e `src/screens/Privacy.jsx` (linha 4).
- Problema: o e-mail é `etealexsantos@outook.com`; "outook.com" parece erro de digitação de "outlook.com".
- Verificar: o responsável confirma o endereço.
- Impacto: se estiver errado, relatos e pedidos sobre dados pessoais (LGPD) vão para outro destino.
- Causa: não comprovada.
- Solução: confirmar e, se for o caso, corrigir nos dois arquivos.
- Teste: enviar uma mensagem do app e receber no endereço certo.

**A-07 · MÉDIO · segurança (privacidade) · ⏳ pendente · comprovado no código**
- Local: `supabase/migrations/20261224120000_base.sql` (política `rides_select_own_active`), `Privacy.jsx` (linha 27).
- Problema: a política diz que a viagem "some sozinha depois de 3 horas", mas a linha só fica oculta; continua no banco até nova viagem, desembarque ou exclusão da conta, e também fica fora de "Exportar meus dados".
- Verificar: após 3 h, consultar `rides` pelo painel do banco.
- Impacto: o texto de privacidade não descreve o que é guardado.
- Causa: não há limpeza agendada.
- Solução: apagar viagens vencidas (rotina no banco) ou corrigir o texto.
- Teste: viagem com mais de 3 h não existe na tabela (ou o texto diz que fica guardada).

**A-08 · MÉDIO · dados · ✅ v0.2.38 · comprovado**
- Feito: o texto passa a dizer que o registro muda só a lotação que a própria pessoa vê.
- Local: `src/screens/Bus.jsx` (linha 82).
- Problema: "Ajude outros passageiros" sugere que o relato chega aos outros; ele só altera a tela de quem relatou.
- Verificar: relatar em uma conta e olhar em outra.
- Impacto: expectativa falsa.
- Causa: relatos não são agregados (sugestão 7.2 #2).
- Solução: mudar o texto até a agregação existir.
- Teste: o texto descreve o efeito real.

**A-09 · MÉDIO · dados · ✅ v0.2.38 · comprovado**
- Feito: legenda "saída do terminal (estimada)"; "Próximas saídas" e filtro "Saem em breve".
- Local: `BusItem.jsx`, "Próximos ônibus" em `Main.jsx`.
- Problema: "4 min" e "Chegando" aparecem sem "estimado" e se referem ao terminal de origem; "Próximos ônibus" não usa a localização. A explicação só existe na tela da linha.
- Verificar: abrir Início e Linhas.
- Impacto: o passageiro pode achar que o ônibus está chegando à sua parada.
- Causa: falta rótulo nas listas.
- Solução: "~4 min" com legenda "saída do terminal" e título que não prometa proximidade.
- Teste: todas as listas indicam que é estimativa e de onde.

**A-10 · MÉDIO · UI (acessibilidade) · ✅ v0.2.41 · comprovado no navegador**
- Feito: opacidades do texto pequeno da tela da linha (tema claro) subidas; medido: nenhum texto abaixo de 4,5:1 em 10 telas, claro e escuro.
- Local: `style.css` (tela `#linha`, tema claro): `.bd-sched small`, `.bd-fine`, `.bd-dir-label`, `.bd-gap`, texto de "Reportar lotação".
- Problema: contraste abaixo de 4,5:1 (2,23 no "→ destino"; 3,04 a 4,22 nos demais). Tema escuro passou nos textos.
- Verificar: medidor de contraste na tela da linha.
- Impacto: texto pequeno ilegível sob sol.
- Causa: opacidade/cores claras em texto de 11 px.
- Solução: escurecer no cartão claro e clarear sobre o roxo.
- Teste: 4,5:1 ou mais nos dois temas.

**A-11 · MÉDIO · programação · ✅ v0.2.44 · comprovado no código**
- Feito: o mapa usa `geocode.js` (um só intervalo e cache para as duas telas) e `distanceM` (agora em `src/lib/geo.js`).
- Local: `src/screens/MapScreen.jsx` (linhas 36 a 100 e ~388), `src/lib/geocode.js`, `src/lib/planner.js`.
- Problema: a busca de endereço e o cálculo de distância estão duplicados; mapa e planejador têm limites de frequência independentes e podem, juntos, passar de 1 requisição por segundo ao Nominatim.
- Verificar: comparar os arquivos.
- Impacto: risco de bloqueio do serviço e correções feitas em um só lugar.
- Causa: o mapa não foi adaptado quando `geocode.js` foi criado.
- Solução: o mapa usar `geocode.js` e `distanceM`.
- Teste: buscas seguidas nas duas telas respeitam um único intervalo; suíte do mapa sem regressão.

**A-12 · MÉDIO · desempenho · ⏳ pendente · comprovado**
- Local: app inteiro (não há service worker nem manifesto).
- Problema: recarregar sem internet mostra o erro do navegador; o app não abre.
- Verificar: entrar, ficar offline e recarregar.
- Impacto: passageiro em área sem sinal fica sem itinerários e horários.
- Causa: nada é guardado para uso offline.
- Solução: service worker para o app e os dados (PWA); enquanto isso, não prometer abertura offline no README.
- Teste: recarregar offline abre linhas e horários.

**A-13 · MÉDIO · programação (documentação) · ✅ v0.2.45 · comprovado**
- Feito: README (status, contas, uso sem internet, estrutura, rotas, dados salvos, observações, nomes de parada), introdução da seção 3 e `THREAT-MODEL.md` atualizados pelo código. O modelo de ameaças continua rascunho até o dono revisar.
- Local: `README.md` (linhas 15 e "Dados salvos"/estrutura/testes), introdução da seção 3 deste arquivo, `THREAT-MODEL.md`.
- Problema: trechos desatualizados: "Sem internet o app abre com a última cópia" (só vale com o app já aberto); estrutura e testes incompletos; a seção 3 ainda diz "100% client-side"; o modelo de ameaças é rascunho.
- Verificar: comparar com o código.
- Impacto: quem mantém o projeto decide com base em informação antiga.
- Causa: documentos não acompanharam o backend e o planejador.
- Solução: revisar os textos.
- Teste: cada afirmação conferida no código.

**A-14 · MÉDIO · UX (acessibilidade) · ✅ v0.2.41 · comprovado no código e no navegador**
- Feito: botões "Aproximar o mapa" e "Afastar o mapa" (à esquerda no celular em pé, à direita no desktop, na linha dos demais botões no celular deitado); testados sem sobreposição com busca, cartão da linha, painel e atribuição.
- Local: `MapScreen.jsx` (linha 480, `zoomControl: false`).
- Problema: não há botões de zoom; no celular, afastar o mapa exige gesto de pinça (WCAG 2.5.1).
- Verificar: tentar afastar com um dedo só.
- Impacto: pessoas com limitação motora ou usando uma mão.
- Causa: controle desligado.
- Solução: botões +/− junto dos botões flutuantes.
- Teste: zoom com um toque e por teclado, sem cobrir a atribuição.

**A-15 · BAIXO · UX · ✅ v0.2.39 · comprovado**
- Feito: aviso "Linha X não encontrada." ao ser levado para a lista.
- Local: `Bus.jsx` (linha 227).
- Problema: `#linha?linha=999999` leva à lista sem avisar.
- Verificar: abrir o endereço. Impacto: link antigo parece defeito. Causa: redirecionamento sem mensagem.
- Solução: aviso "Linha não encontrada". Teste: abrir linha inexistente mostra o aviso.

**A-16 · BAIXO · programação · ✅ v0.2.39 · comprovado no código, não reproduzido**
- Feito: a marca de recuperação pendente passa a ficar no aparelho (só o id da conta) e é apagada ao salvar a senha, ao cancelar/sair e ao entrar com senha. Limite do teste: o evento real do link do e-mail só se confirma com o Supabase real.
- Local: `src/lib/auth.js` (linha 20).
- Problema: o estado de recuperação de senha fica só em memória; recarregar no meio do fluxo entra no app sem definir a senha nova.
- Verificar: abrir o link do e-mail e recarregar (precisa do Supabase real). Impacto: a senha antiga (esquecida) continua. Causa: variável não persistida.
- Solução: guardar o estado em `sessionStorage`. Teste: recarregar mantém a tela de nova senha.

**A-17 · BAIXO · UI (acessibilidade) · ✅ v0.2.41 · comprovado**
- Feito: `aria-invalid` e `aria-describedby` ligados à mensagem de cada campo; erro geral do formulário com `role="alert"`; ícone do olho com `aria-hidden`.
- Local: `Login.jsx` e `components/Fields.jsx`.
- Problema: erros de formulário não ligam ao campo (`aria-invalid`/`aria-describedby`).
- Verificar: enviar o cadastro vazio e inspecionar. Impacto: leitor de tela não informa qual campo errou. Causa: atributos ausentes.
- Solução: adicionar os dois atributos. Teste: leitor de tela anuncia o erro no campo.

**A-18 · BAIXO · UI · ✅ v0.2.43 · comprovado**
- Feito: mínimo de 12 px; subtítulos de Configurações e Perfil agora quebram linha em vez de cortar com "…".
- Local: `style.css` (Início, Linhas, Linha, Configurações, Perfil, Reportar).
- Problema: textos de 10,9 a 11,5 px. A WCAG não fixa mínimo; é questão de legibilidade.
- Verificar: estilos computados. Impacto: leitura difícil para baixa visão. Causa: valores em `rem` pequenos.
- Solução: mínimo de 12 px. Teste: nenhum texto abaixo de 12 px e sem novos cortes.

**A-19 · BAIXO · programação · ✅ v0.2.44 · comprovado por busca no código**
- Feito: estilos `.bd-dot`, `.bd-count`, `.bd-total`, `.bd-thanks` e a função `stopHasName` removidos.
- Local: `style.css` (`.bd-dot`, `.bd-count`, `.bd-total`, `.bd-thanks`), `src/lib/lines.js` (`stopHasName`).
- Problema: estilos e função sem uso. Verificar: `grep` em `src`. Impacto: só manutenção. Causa: sobras do fluxo antigo de relatos.
- Solução: remover. Teste: build e telas sem diferença.

**A-20 · BAIXO · dados · ✅ v0.2.46 · comprovado no código**
- Feito: nome do arquivo exportado, saudação e data do relato por e-mail usam o fuso do Recife (`src/lib/recife.js`).
- Local: `Config.jsx` (linha 55) e saudação em `Main.jsx`.
- Problema: o nome do arquivo exportado usa a data em UTC (depois das 21 h sai com o dia seguinte) e a saudação usa o fuso do aparelho, não o do Recife.
- Verificar: exportar às 22 h. Impacto: pequeno. Causa: `toISOString()`.
- Solução: usar `America/Recife`, como nos horários. Teste: relógio simulado às 22 h.

**A-21 · BAIXO · programação · ✅ v0.2.41 (confirmar com leitor de tela) · SUSPEITA**
- Feito: região de aviso para leitor de tela sempre montada; o aviso visual fica escondido do leitor para não ler duas vezes. Falta confirmar com leitor de tela real.
- Local: `src/lib/ToastContext.jsx`.
- Problema: a região de aviso pode ser criada junto com o texto; alguns leitores de tela não anunciam.
- Verificar: NVDA/TalkBack. Impacto: avisos não ouvidos. Causa: não comprovada.
- Solução: manter a região sempre montada. Teste: leitor anuncia cada aviso.

**A-22 · BAIXO · UI · ✅ v0.2.41 · comprovado no navegador**
- Feito: texto da nota em coluna flexível ao lado do ícone.
- Local: `style.css` (linha 746, `.bd-note { flex-wrap: wrap; }`).
- Problema: com o texto longo de "Cheio", o ícone de pessoa fica sozinho acima da frase. *(visto nos testes do Lote 1; já existia)*
- Verificar: abrir uma linha cheia em 390 px. Impacto: só visual. Causa: a frase quebra para a linha de baixo do ícone.
- Solução: ícone e frase sem quebra entre si. Teste: ícone ao lado do texto de 280 a 430 px.

**A-23 · BAIXO · programação · ⚠️ reaberto na v0.2.48 (ver A-34) · v0.2.40 · comprovado no navegador (achado no Lote 2)**
- Feito: `fitBounds` sem animação no `RouteMap`; o gesto que gerava o erro não gera mais (testado de 280 a 1280 px, claro e escuro).
- Local: `src/screens/Planner.jsx`, componente `RouteMap` (cria e remove o mapa Leaflet).
- Problema: sair do planejador logo depois de trocar de opção (o mapa ainda está animando) gera no console "Cannot read properties of undefined (reading '_leaflet_pos')". Reproduz igual na v0.2.38.
- Verificar: planejar com 2 ou mais opções, tocar na 2ª e, de imediato, tocar na linha do passo a passo; olhar o console (390 px).
- Impacto: nenhum visível; só ruído no console.
- Causa provável: o mapa é removido com a animação do `fitBounds` em andamento.
- Solução: `fitBounds` sem animação (`animate: false`) ou parar o movimento antes de `map.remove()`.
- Teste: o mesmo gesto sem erro no console, de 320 a 1280 px.

**A-24 · BAIXO · UX · ✅ v0.2.41 · comprovado no navegador (achado ao testar a v0.2.40)**
- Feito: trecho a pé de menos de 30 m não vira passo nem selo.
- Local: `src/screens/Planner.jsx`, componente `Steps` (trecho a pé).
- Problema: aparece "Caminhe 0 m (~1 min) até o destino" quando o destino é a própria parada.
- Verificar: planejar de "Joana Bezerra" para "Cajueiro Seco" e abrir a opção 2.
- Impacto: passo sem sentido no passo a passo.
- Causa provável: o trecho a pé final não é descartado quando mede menos que o limite.
- Solução: não mostrar trecho a pé de menos de ~30 m (ou escrever "Você já chega ao destino").
- Teste: nenhuma opção mostra "Caminhe 0 m".

**A-25 · ALTO · dados · ✅ v0.2.42 · relatado pelo usuário**
- Problema: no mapa, as linhas azuis dos ônibus passavam por fora das ruas.
- Causas: (1) o planejador ligava as paradas com retas, cortando quarteirões; (2) o script simplificava os trajetos com tolerância de ~11 m (790 de 799 trajetos desviavam mais de 8 m em algum ponto).
- Feito: o planejador desenha o trecho recortado do traçado da linha (`src/lib/shape.js`); tolerância de ~2 m no `scripts/reduzir_gtfs.py` e dados regerados (mesmo feed e mesma data).
- Medido contra o feed oficial: desvio máximo de 2,8 m (antes 11,5 m). Em 3.985 trechos conferidos, 3 não casam com o traçado e continuam em retas (linhas 159, 1906 e 2441).
- Limite: o desenho não fica melhor que o do feed. Há 946 retas com mais de 300 m no próprio `shapes.txt` (a maior com 2 km), que podem sair da rua em curvas. Não conferido sobre o mapa de ruas (tiles bloqueados no ambiente de teste).

**A-26 · BAIXO · UI · ✅ v0.2.46 · comprovado no navegador (achado no Lote 4b)**
- Era maior que o registrado: medindo todas as linhas, a tabela passava da área em 371 de 397 em 280 px e saía da tela em 3 linhas (245, 255, 256) em 320 px; havia ainda o cartão de código longo, a etiqueta "Início" e o botão de favorito apertados.
- Feito: nomes longos quebram linha; abaixo de 360 px a tabela fica mais compacta; abaixo de 320 px o código da linha vai para cima do nome.
- Local: tabela "Horários" da tela da linha (`.bd-sched`).
- Problema: em 280 px de largura a tabela passa cerca de 3 px da borda direita. Já acontecia na v0.2.42.
- Solução: reduzir o espaçamento das colunas em telas muito estreitas. Teste: tabela dentro da tela em 280 px.

### 9.2 Melhorias (não são erros; aguardam autorização)

| # | Categoria | Onde | Sugestão | Como confirmar |
|---|---|---|---|---|
| M-01 | UX | Mapa, painel "Paradas" | 482 linhas em ordem alfabética sem filtro: mostrar as mais próximas ou pedir busca. | achar uma parada em poucos toques |
| M-02 | UX | Mapa, "Localização" | avisar quando o usuário está fora do Grande Recife. | localização simulada fora da região |
| M-03 | desempenho | build | carregar só os ícones usados do Font Awesome (CSS de 146 kB e várias fontes). | comparar tamanho do build |
| M-04 | programação | repositório | adicionar linter e testes de tela (hoje só 31 testes de unidade, 21 Python e os de RLS). | comando único no `package.json` |
| M-05 | UX (opcional) | tema claro/escuro | salvar o tema na conta (Supabase), mantendo a cópia local; hoje vale só no aparelho (`painel:tema`). Precisa de um SQL no painel. | entrar em outro aparelho e ver o mesmo tema |

Não verificadas como problema: o mapa abriu em 0,3 s (CPU normal) e 0,8 s (CPU 4× mais lenta, maior tarefa 214 ms) no computador de teste, sem os tiles.

### 9.3 Anteriores

| Item | Situação conferida nesta auditoria |
|---|---|
| 2.7 | ✅ resolvido: `formatTime`/`formatEta` não existem mais no código. |
| 2.12 | ✅ resolvido na v0.2.44 (o sprite continua no `index.html`, com ids `ic-`). |
| 3.5 (parcial), 3.7, 3.8 | 3.7 ✅ v0.2.47; 3.8 aguarda rodar o SQL; 3.5 depende do painel. |
| 4.4, 4.6 | ✅ resolvidos na v0.2.45. |
| 5.8 | ✅ resolvido na v0.2.42. |
| 5.10 | ✅ resolvido na v0.2.42. |
| 2.6, 2.8, 2.9, 3.2, 3.4, 4.1 a 4.3 | não reavaliados; situação registrada mantida. |
| Seção 8, limites | ⏳ regerar os dados: há serviços do feed vencidos a partir de 27/12/2026 (dados gerados em 23/12). |
| 7.4 | ⏳ `paradas_nomes.json` ainda não foi gerado. |

### 9.4 Testes e limitações

- **Executados e aprovados:** `node --check`; `npm test` (31/31); testes Python (21); build de produção em pasta separada; `npm audit` (0 vulnerabilidades); regras RLS em PostgreSQL 16 local (94/94); navegação em Chrome em 320, 390, 430, 768, 1280 px e 844×390, tema claro e escuro, sem erro no console (serviços externos bloqueados no ambiente e Supabase simulado).
- **Executados e reprovados:** cortes e sobreposição (A-03, A-04), contraste (A-10), volta à origem (A-05), abrir sem internet (A-12).
- **Não disponíveis:** linter do projeto, verificação de tipos (projeto em JavaScript), suíte de integração no repositório, ferramenta automática de acessibilidade (axe).
- **Não realizados:** Supabase real e e-mails; Nominatim; `routing.openstreetmap.de`; tiles do OSM; Google Fonts; script de nomes com dados reais; cabeçalhos reais no Vercel; aparelhos físicos; Safari e Firefox; leitor de tela. Um possível aviso repetido ao refazer a busca depois de falha no traçado não foi confirmado.
- Observação: não foi feita exploração ativa do site publicado nem criada conta ou relato nele.

### 9.5 Ordem sugerida de correção

1. A-06 (confirmar o e-mail).
2. A-01, A-02, A-09, A-08 (textos e rótulos; risco baixo).
3. A-03, A-04 (cortes no celular).
4. A-05 (voltar e manter a busca).
5. A-07 e, antes de abrir ao público, 3.8.
6. A-10, A-14, A-17 (acessibilidade).
7. A-11 (unificar a busca de endereço, com testes), A-12.
8. A-13 e os BAIXOS.

## 10. Plano de lotes (a partir da v0.2.38)

### Regras de cada lote
1. Um lote por versão, só com itens da mesma área (no máximo 6).
2. Só começa depois de o usuário ver o lote anterior funcionando e autorizar.
3. Antes: guardar cópia da versão atual e rodar os testes, para ter com o que comparar.
4. O critério de aceite de cada item é o "Teste" descrito na seção 9.
5. Depois: testes de unidade, build, telas de 280 a 1280 px nos temas claro e escuro, console sem erro e comparação com a versão anterior.
6. Item que não passar sai do lote e continua pendente. Se o lote quebrar algo no Vercel, voltar ao zip anterior.
7. Item achado durante um lote é registrado, não entra no lote em andamento.

### Lotes
| Lote | Versão | Itens | Risco | Depende de | Situação |
|---|---|---|---|---|---|
| 1. Cartões e textos | v0.2.38 | A-01, A-02, A-03, A-04, A-08, A-09 | baixo | — | ✅ entregue; conferir no Vercel |
| 2. Navegação | v0.2.39 | A-05, A-15, A-16 | médio | A-16: teste do usuário com o Supabase real | ✅ entregue; conferir no Vercel |
| 3. Privacidade e contato | a definir | A-07, A-20 | médio | A-07: adiado por decisão do usuário (viagens com mais de 3 h entram depois como rota opcional); precisa de migração no Supabase | ⏳ A-06 já saiu na v0.2.40 |
| 4. Acessibilidade e leitura | v0.2.41 | A-10, A-14, A-17, A-21, A-22, A-24 | baixo | A-21: leitor de tela do usuário | ✅ entregue; conferir no Vercel |
| 4b. Tamanho das fontes | v0.2.43 | A-18 | médio (muda muitas telas) | — | ✅ entregue; conferir no Vercel |
| 5. Acessibilidade antiga | v0.2.42 | 5.5, 5.6, 5.8, 5.10 | baixo | — | ✅ entregue; conferir no Vercel |
| 6. Limpeza de código | v0.2.44 | A-11, A-19, 2.12 | médio | — | ✅ entregue; conferir no Vercel |
| 7. Uso sem internet | a definir | A-12 | alto (cache pode prender versão antiga) | autorização própria | ⏸️ adiado pelo usuário |
| 8. Documentos e mapa | v0.2.45 | A-13, 4.4, 4.6 | baixo | — | ✅ entregue; conferir no Vercel |
| Ajustes pontuais | v0.2.46 | A-20, A-26 | baixo | — | ✅ entregue; conferir no Vercel |
| Final: antes de abrir ao público | v0.2.47 | 3.8, 4.2, 4.3, 3.5, 3.7 | alto | decisões do usuário | ✅ código entregue; faltam os passos do dono |

Melhorias M-01 a M-05 ficam fora dos lotes até serem autorizadas. Itens não reavaliados na auditoria (2.6, 2.8, 2.9, 3.2, 3.4, 4.1) devem ser conferidos antes de entrar em um lote.

### Lote 1 — resultado dos testes (27/12/2026)
- Medição elemento por elemento (corte e sobreposição) em 280, 320, 360, 390, 430, 768, 900, 1280 e 844×390, claro e escuro, Início, Linhas e 3 linhas, incluindo o aviso "Entrei no ônibus": nenhuma falha e nenhum erro no console.
- 31 testes JavaScript aprovados e build sem erro.
- Verificações de fluxo comparadas com a v0.2.37: sem regressão depois de atualizar os textos esperados (fluxo 29/29, viagem 26/26, linhas 22/22, horários 34/34). Um teste antigo do filtro por tempo já falhava igual na v0.2.37 (expectativa do tempo dos dados de exemplo).
- Não testado: Vercel, aparelho físico, Safari e leitor de tela.

### Lote 2 — resultado dos testes (28/12/2026)
- Navegador (Chrome automatizado, claro e escuro, 320, 390 e 1280 px; 74 verificações): 70 aprovadas. As 4 que não passaram são só o erro de console do Leaflet em 320 e 390 px (A-23, já existia na v0.2.38).
- Cobriu: Voltar da linha aberta pelo planejador, pelo mapa, pelo início e direto; partida, chegada, opções e opção aberta mantidas ao voltar; "Detalhes" e Voltar do mapa; aviso de linha inexistente; tela "Nova senha" depois de recarregar com recuperação pendente, e a marca apagada ao salvar, ao cancelar e ao entrar com outra senha.
- Defeitos achados e corrigidos durante o lote: Voltar da linha apontava de novo para o planejador depois de "Detalhes" (o roteador não distinguia voltar de avançar); e o Voltar trazia o filtro "Favoritos" na volta à lista de Linhas (as listas voltam sem filtro, como antes).
- Regressão comparada com a v0.2.38: fluxo 29/29, viagem 26/26, linhas 22/22, horários 34/34; 31 testes JavaScript; build sem erro.
- Limites: o evento real do link de recuperação do e-mail (A-16) e a conta real só podem ser confirmados no Supabase/Vercel; o Voltar do navegador conta como navegação comum (o Voltar do app é que desempilha); a busca guardada vale só enquanto a aba estiver aberta; Safari e Firefox não testados.

### v0.2.40 — pedido do usuário + A-06 + A-23 (28/12/2026)
- **Mudança pedida (planejador):** o passo a passo e o mapa agora abrem logo abaixo da opção escolhida; ao escolher outra, o detalhe da anterior fecha e o novo abre abaixo da nova. A opção escolhida é levada à vista. O botão da opção passa a usar `aria-expanded` (antes `aria-pressed`).
- **A-06** corrigido (outlook.com) e **A-23** corrigido (efeito colateral direto da mudança acima, pois o mapa agora é recriado a cada escolha).
- **A-07** continua pendente por decisão do usuário.
- Testes: 120 verificações no navegador (280, 320, 390, 430, 768 e 1280 px, claro e escuro): detalhe logo abaixo da opção, só um aberto, opção à vista, sem corte, mapa com tamanho, volta de uma linha mantém a opção aberta, console sem erro. Regressão: fluxo 29/29, viagem 26/26, linhas 22/22, horários 34/34, navegação do Lote 2 74/74; 31 testes JavaScript; build sem erro.
- Limites: Vercel, aparelho físico, Safari e leitor de tela não testados.

### Lote 4 — resultado dos testes (28/12/2026)
- Navegador (claro e escuro; 280x560, 320x568, 390x844, 430x932, 667x375, 844x390, 768x1024 e 1280x800; 163 verificações): todas aprovadas. Cobriu: zoom muda de nível com um toque e tem foco visível; botões de zoom sem sobreposição com busca, cartão da linha, painel "Paradas" aberto e atribuição do mapa; aviso lido pela região fixa; ícone da nota na mesma linha do texto; nenhum "Caminhe 0 m"; atributos de erro nos campos; console sem erros.
- Contraste medido (opacidade incluída) em 10 telas, claro e escuro: nenhum texto abaixo de 4,5:1.
- Defeito achado e corrigido durante o lote: no celular deitado a coluna de zoom à esquerda encostava no cartão da linha e no painel; os 4 botões agora ficam na mesma linha, ao lado da busca.
- Regressão: fluxo 29/29, viagem 26/26, linhas 22/22, horários 34/34, navegação 74/74, planejador 120/120, cartões (108 telas) sem corte; 31 testes JavaScript; `npm audit` sem vulnerabilidades; build sem erro.
- Limites: A-21 só se confirma com leitor de tela real (TalkBack/NVDA); o botão de zoom não desativa nos limites do mapa; Vercel, aparelho físico e Safari/Firefox não testados.

### Lote 5 + A-25 — resultado dos testes (29/12/2026)
- Acessibilidade (claro 390, escuro 320, claro 1280): um `<h1>` e um `<main>` por tela, títulos sem saltos, nenhum ícone exposto, nenhum controle sem nome; abas pelo teclado; foco no título após navegar; console sem erro.
- Rotas: trajetos novos comparados ponto a ponto com o `shapes.txt` oficial; recorte do planejador conferido em imagem contra o traçado oficial (linhas 170 e 243).
- Regressão: fluxo 29/29, viagem 26/26, linhas 22/22, horários 34/34, navegação 74/74, planejador 144/144, telas do Lote 4 163/163, cartões (108 telas) sem corte; contraste sem falha em texto visível; 36 testes JavaScript e 21 Python; build sem erro.
- Custo: os trajetos (baixados só no mapa e no planejador) passaram de ~218 para ~259 kB comprimidos.
- Limites: ruas do mapa, Vercel, aparelho físico, Safari e leitor de tela não testados.

### Lote 4b — resultado dos testes (29/12/2026)
- 288 medições (claro e escuro; 280 a 1280 px e celular deitado; todas as telas, planejador, aviso "Entrei no ônibus" e mapa): nenhum texto abaixo de 12 px.
- Cortes: os dos subtítulos de Configurações e Perfil sumiram; sobra só a tabela de horários em 280 px (A-26, já existia).
- Regressão e contraste sem falha; 36 testes JavaScript; build sem erro.
- Limites: Vercel, aparelho físico, Safari e leitor de tela não testados.

### Lote 6 — resultado dos testes (29/12/2026)
- Telas comparadas pixel a pixel com a v0.2.43 (320, 390 e 1280 px, claro e escuro): Perfil, Reportar, Privacidade, Planejar e duas linhas idênticas; Configurações só muda na versão.
- Busca de endereço no mapa (serviço simulado): pino e popup, cache, intervalo de 1 s, busca abandonada não enviada, aviso de excesso e intervalo dividido com o planejador.
- 39 testes JavaScript (3 novos, da busca de endereço); regressão sem falha; build sem erro.
- Limites: Nominatim real, Vercel, aparelho físico e Safari não testados.

### Lote 8 — resultado dos testes (30/12/2026)
- Documentos conferidos contra o código; os 94 testes de regras do banco rodaram num Postgres local (94/94).
- Mapa e planejador: crédito com link, sem sobrepor botões (280 a 1280 px e celular deitado, claro e escuro).
- Ícone da aba carregado sem erro; `theme-color` muda com o tema, na abertura e no interruptor.
- 39 testes JavaScript e 21 Python; regressão sem falha; build sem erro.
- Limites: Vercel, aparelho físico (cor da barra do navegador) e Safari não testados. O `THREAT-MODEL.md` precisa da revisão do dono.

### A-20 e A-26 — resultado dos testes (30/12/2026)
- Tela da linha: as 397 linhas com horários em 280, 300, 320, 360, 390, 900 e 1280 px, sem nada fora da borda.
- Fuso: aparelho em 6 fusos, inclusive virada de ano: saudação, nome do arquivo e data do relato seguem o Recife.
- Telas em 360, 390 e 1280 px (claro e escuro) idênticas às da v0.2.45.
- 42 testes JavaScript (rodados em 4 fusos) e 21 Python; regressão sem falha; build sem erro.
- Limites: Vercel, aparelho físico e Safari não testados.

### Lote final — resultado dos testes (30/12/2026)
- Nomes legíveis: "Metrô Centro 1", "Metrô Centro 2", "Metrô Sul", "VLT Cabo" e "VLT Curado" (o código continua nos endereços, favoritos e viagem).
- Banco: 101/101 no Postgres local (7 novos sobre o login recente).
- Navegador com os cabeçalhos do `vercel.json`: mapas sem bloqueio, metrô em 280 a 1280 px, busca, foto (recusas e formatos aceitos), exclusão de conta no servidor falso.
- 47 testes JavaScript; regressão sem falha.

**Passos do dono:** (1) rodar a migração 5 no `emptybus-dev` e testar "Excluir minha conta" numa conta de teste; (2) em Authentication > Providers > Email, senha mínima 8 com letras e números; (3) decidir provedor de mapa e satélite antes de abrir ao público.

## 11. Verificação pós-lote final (v0.2.47, 30/12/2026)

Revisão independente do código mais testes de cenários não cobertos antes (servidores simulados). **Nada foi corrigido.** "Comprovado" = reproduzido em execução; "no código" = só lido.

**A-27 · ALTO · contas · ✅ v0.2.49 · no código (e reproduzido pelo revisor)**
- Feito: o verificador PKCE é gravado sempre no `localStorage`.
- Problema: "Esqueci minha senha" pode falhar depois de uma tentativa de login sem "Manter conectado".
- Local: `src/lib/supabase.js` (`storage.setItem`), `src/lib/auth.js`
- Cenário: errar a senha com a caixa desmarcada, pedir o link e abri-lo em aba nova: o verificador ficou no `sessionStorage` e o link não conclui. O cadastro usa o mesmo caminho.
- Solução: gravar o verificador (`code-verifier`) sempre no `localStorage`.

**A-28 · ALTO · planejador · ✅ v0.2.50 · comprovado**
- Feito: para cada rota é procurada a última saída que ainda chega a tempo (folga de 1 min). Em 894 consultas com dados reais, os falsos "não há opção" foram de 205 para 0; em 7 ainda existe uma saída alguns minutos mais tarde que a sugerida.
- Problema: "Chegar até" diz que não há opção quando há.
- Local: `src/lib/planner.js` (`planArriveBy`)
- Cenário: Joana Bezerra → Cajueiro Seco, chegar até 10h de 30/12: responde que nada chega a tempo, mas saindo 125 min antes chega às 09:55. O revisor mediu 193 falsos "não há" em 1.350 consultas (14%).
- Solução: testar saídas progressivamente mais cedo e manter tudo o que chega a tempo.

**A-29 · ALTO · planejador · ✅ v0.2.50 · comprovado**
- Feito: não sugere saída anterior a agora; se o trecho a pé pelas ruas passar do horário pedido, a opção é marcada "Passa do horário", com o atraso em minutos.
- Problema: "Chegar até" sugere saída que já passou e não reconfere depois da rota a pé real.
- Local: `src/lib/planner.js` (`planArriveBy`, `applyWalk`)
- Cenário: às 15:00, pedir chegada até 15:10 mostra "13:10 → ~15:08". O revisor também mostrou opção passando 9,7 min do prazo quando a caminhada real é maior que a estimada.
- Solução: descartar saídas anteriores a agora; depois de `applyWalk`, recalcular ou avisar o atraso.

**A-30 · ALTO · contas · ✅ v0.2.49 · no código (e reproduzido pelo revisor)**
- Feito: foto ausente conta como "sem foto"; se a exclusão falhar, a foto volta para a conta (ou o perfil deixa de apontar para ela).
- Problema: Se a exclusão da conta falha, a foto já foi apagada e "Exportar meus dados" passa a falhar.
- Local: `src/lib/cloud.js` (`deleteAccount`, `downloadPhoto`)
- Cenário: a remoção da foto funciona e `delete_my_account` falha (rede ou recusa). A migração 5 da v0.2.47 cria mais um motivo de recusa: **corrigir antes de levar à produção.**
- Solução: tratar arquivo ausente como "sem foto" e limpar `photo_path` quando a exclusão falhar.

**A-31 · MÉDIO · contas · ✅ v0.2.49 · no código (e reproduzido pelo revisor)**
- Feito: com a sessão guardada e o servidor sem resposta, as cópias locais ficam e o login avisa; tentar entrar sem rede não apaga mais a sessão.
- Problema: Sessão vencida com o servidor inacessível cai no login e apaga as cópias locais.
- Local: `src/lib/auth.js` (início)
- Cenário: abrir com token vencido e Supabase sem resposta: tela de login e cópias de favoritos e foto apagadas.
- Solução: não chamar `purgeLocalData` quando `getSession` falhar.

**A-32 · MÉDIO · planejador · ✅ v0.2.50 · no código (e reproduzido pelo revisor)**
- Feito: só a resposta da busca mais recente preenche a lista; digitar ou escolher descarta a anterior.
- Problema: Resposta de uma busca de endereço antiga aparece sob um texto novo.
- Local: `src/screens/Planner.jsx` (`PlacePicker.search`)
- Cenário: buscar um endereço e digitar outro antes da resposta: a sugestão antiga aparece e dá para escolher o ponto errado.
- Solução: numerar as buscas e ignorar a resposta se o texto mudou.

**A-33 · MÉDIO · dados · ⏳ pendente · no código (linhas reproduzidas pelo revisor)**
- Problema: Favoritar e desfavoritar com rede que falha deixa a estrela no estado errado.
- Local: `src/lib/DataContext.jsx`, `src/screens/MapScreen.jsx` (mesmo padrão em paradas e viagem, só lido)
- Cenário: dois toques antes da primeira resposta e as duas gravações falham: a estrela fica marcada sem nada salvo.
- Solução: voltar ao último estado confirmado pelo servidor.

**A-34 · BAIXO · mapa · ⏳ pendente · comprovado**
- Problema: O erro `_leaflet_pos` do A-23 continua no mapa principal (a correção da v0.2.41 cobriu só o planejador).
- Local: `src/screens/MapScreen.jsx`
- Cenário: tocar em "+" e sair logo da tela: erro no console em 8 de 8 tentativas. Sem efeito visível.
- Solução: desligar a animação de zoom ou parar o mapa antes de removê-lo. Observado à parte, só com relógio simulado: erro `clearRect` no desenho do mapa; conferir junto.

**A-35 · BAIXO · perfil · ⏳ pendente · no código (e reproduzido pelo revisor)**
- Problema: Foto PNG ou WebP transparente fica com fundo preto.
- Local: `src/screens/Profile.jsx` (`onFile`)
- Cenário: enviar um PNG com fundo transparente.
- Solução: pintar o fundo de branco antes de desenhar.

**A-36 · BAIXO · desenvolvimento · ⏳ pendente · no código (e reproduzido pelo revisor)**
- Problema: Busca de endereço do planejador trava em `npm run dev` (o site publicado não é afetado).
- Local: `src/screens/Planner.jsx` (`alive`)
- Cenário: em `StrictMode` o indicador fica falso e o botão continua em "Buscando endereço…".
- Solução: marcar `alive.current = true` dentro do efeito.

**A-37 · BAIXO · perfil · ⏳ pendente · suspeita, só lida**
- Problema: Download atrasado da foto antiga pode sobrepor uma foto nova.
- Local: `src/screens/Profile.jsx`
- Cenário: envio de foto enquanto a anterior ainda baixa.
- Solução: ignorar o download se já houve envio.

**A-38 · BAIXO · UI (acessibilidade) · ⏳ pendente · comprovado em teste, a conferir no aparelho**
- Problema: Com a fonte do navegador em 200%, um filtro da tela Linhas passa da borda.
- Local: `src/styles/style.css` (filtros)
- Cenário: largura de 390 px e fonte raiz em 200%.
- Solução: permitir que os filtros quebrem de linha.

### 11.1 Sem problema encontrado
Endereços inválidos na barra (11 casos), 60 trocas rápidas de tela, armazenamento local corrompido, sair em uma aba com outra aberta, fonte 200% nas demais telas; `shape.js`, `recife.js`, `lineLabel.js`, `tiles.js`, `vercel.json` e a migração 5 (só leitura).

### 11.2 Lotes propostos (aguardam autorização)
| Lote | Itens | Risco |
|---|---|---|
| 9 ✅ v0.2.49 | A-27, A-30, A-31 (contas) | médio |
| 10 ✅ v0.2.50 | A-28, A-29, A-32 (planejador) | médio |
| 11 | A-33 a A-38 | baixo |

Não testado: Supabase real, e-mails, Vercel, aparelho físico e Safari.

**v0.2.49 (lote 9):** 124 verificações no navegador (390 e 1440 px, claro e escuro) com Supabase simulado, sem erro no console; 47 testes JavaScript.

**v0.2.50 (lote 10):** 49 testes JavaScript; 48 verificações novas no navegador (280, 390 e 1280 px, claro e escuro) e 90 do planejador, sem erro no console, com serviços externos simulados.

**Sugestão M-06 (aguarda autorização):** em feriado ou dia especial, o planejador diz "Tente outro horário" mesmo quando nenhum horário do dia serve (ex.: 31/12, com linhas que só rodam em dias úteis). Sugerir outro dia e avisar que a data tem horário especial.

## 12. Traçados no mapa (relatado pelo usuário, 01/01/2027)

**A-39 · MÉDIO · mapa · 🟡 script pronto, falta rodar · comprovado**
- Problema: linhas passam fora das ruas, cortam quadras ou parecem usar caminhos que não existem (visto na 2437).
- Causa: o `shapes.txt` do feed é aproximado (na 2437, 104 pontos para 9,6 km, com vãos de até 697 m). O app desenha o que está no feed.
- Solução: `scripts/ajustar_trajetos.py` encaixa os traçados de ônibus nas ruas do OpenStreetMap (serviço Valhalla) e só aceita o resultado que bate com o original. Testado apenas com servidor simulado.
- Falta: rodar no computador do dono (`--linha 2437` primeiro), conferir no mapa e rodar para todas.

**A-40 · BAIXO · mapa · ✅ v0.2.51**
- Problema: ida e volta na mesma rua se sobrepunham ou se cruzavam.
- Feito: cada sentido é desenhado 3,5 px à direita do seu percurso, em qualquer zoom (`src/lib/offset.js`).

