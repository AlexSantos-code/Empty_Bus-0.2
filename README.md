# Empty-Bus

Protótipo web/mobile (largura máxima de 430 px) para acompanhar linhas de ônibus, ver a lotação em tempo real (simulada) e reportar a ocupação do veículo. Interface em português (BR), centrada no Recife-PE.

> Status: protótipo/demonstração. Todo o dado é mock e fica no navegador (`localStorage`). Veja [`error.md`](error.md) para os problemas identificados e o andamento das correções.
>
> **Versão atual: v0.2.5** · veja o [histórico de versões](#histórico-de-versões).

## Funcionalidades

- **Login e cadastro** com validação, senha com PBKDF2 + salt e opção "Manter conectado".
- **Início:** saudação por horário, busca e os próximos ônibus com tempo de chegada e lotação (Vazio / Moderado / Cheio).
- **Linhas de ônibus:** busca, filtros (Todas / Mais próximos / Favoritos) e favoritar linhas.
- **Detalhe da linha:** ocupação, **reportar lotação**, itinerário e atalho para o mapa.
- **Mapa** (Leaflet + OpenStreetMap): paradas, popup, favoritos, geolocalização, camada ruas/satélite e busca por parada, linha **ou endereço** (endereços via Nominatim/OpenStreetMap, só na região do Grande Recife; o texto digitado é enviado a esse serviço de terceiros apenas ao apertar Enter, sem achar parada/linha antes).
- **Configurações e Perfil:** modo escuro, localização, nome, telefone, endereço padrão e foto.
- **Modo escuro** em todas as telas (login, início, linhas, linha, mapa, configurações e perfil), lembrado entre visitas e aplicado antes da primeira pintura, sem piscar.
- **Reportar problema** (Configurações > Suporte): formulário que abre o aplicativo de e-mail com a mensagem pronta (veja [Reportar problema](#reportar-problema)).
- **Layout responsivo:** celular, tablet e desktop (veja [Layout responsivo](#layout-responsivo)).
- **Acessibilidade:** contorno de foco do teclado visível em fundos claros e escuros; atribuição do OpenStreetMap sempre visível no mapa.

## Estrutura

```
empty-bus/
├── index.html        # marcação de todas as telas
├── css/
│   └── style.css     # estilos
├── js/
│   ├── versao.js     # versão do app (APP_VERSION): único lugar a alterar a cada versão
│   ├── auth.js       # cadastro, login e sessão (objeto global Auth)
│   ├── login.js      # tela #login
│   ├── linhas.js     # telas #inicio, #linhas e #linha
│   ├── mapa.js       # tela #mapa (Leaflet)
│   ├── config.js     # telas #config e #perfil
│   ├── reportar.js   # tela #reportar (relato por e-mail)
│   └── rotas.js      # roteador por hash entre as telas
├── error.md          # erros e problemas encontrados na revisão
└── README.md
```

A **ordem dos scripts** em `index.html` importa e foi mantida: `versao.js` → `auth.js` → Leaflet (CDN) → `login.js` → `linhas.js` → `mapa.js` → `config.js` → `reportar.js` → `rotas.js`.

## Rotas (hash)

| Rota | Tela |
|------|------|
| `#login` | Entrar / Cadastrar |
| `#inicio` | Próximos ônibus |
| `#linhas` (`?filtro=fav`) | Linhas de ônibus |
| `#linha?linha=201` | Detalhe da linha e reportar lotação |
| `#mapa` (`?q=`, `?linha=`, `?parada=`) | Mapa |
| `#config` | Configurações |
| `#perfil` | Perfil |
| `#reportar` | Reportar problema (abre um e-mail pronto) |

## Reportar problema

Em **Configurações > Suporte > Reportar um problema** o usuário escolhe o tipo (erro, dado incorreto, sugestão ou outro), escreve a mensagem (de 10 a 1000 caracteres) e envia. Como o app não tem backend, o envio monta um link `mailto:` e abre o aplicativo de e-mail do usuário já endereçado a **etealexsantos@outook.com**, com assunto `[Empty-Bus v<versão>] <tipo>`.

- Por padrão a mensagem inclui informações técnicas (versão do app, tela anterior, tamanho da tela, tema, navegador, data e nome/e-mail da conta). O usuário pode desmarcar essa opção e vê tudo no próprio e-mail antes de enviar. Senhas nunca entram no relato.
- Se o aplicativo de e-mail não abrir, ou a mensagem for grande demais para caber num link, **Copiar mensagem** copia o texto pronto para colar num e-mail.
- O endereço de destino fica em `js/reportar.js` (`REPORT_EMAIL`) e, por estar no código do site, é público. Quando houver backend, troque o envio por uma chamada `fetch()` à API (por exemplo, uma função serverless que envie o e-mail).

## Como publicar uma versão nova

1. Altere `APP_VERSION` em `js/versao.js`. Ela aparece em Configurações > Sobre o app e no assunto dos relatos.
2. Acrescente a linha da versão no **Histórico de versões** abaixo, atualize o número em "Versão atual" no topo e marque o que foi corrigido no `error.md`.
3. Faça o commit e o push. Se o repositório está ligado ao Vercel, o deploy sai sozinho; confirme que ficou em "Ready" antes de testar.

## Layout responsivo

O CSS é *mobile first*: o layout de celular (coluna de até 430 px) é a base e as regras `@media` ficam no final de `css/style.css`.

| Largura | O que muda |
|---------|-----------|
| até 359 px | espaçamentos e fontes um pouco menores |
| a partir de 600 px (tablet) | fundo roxo ocupa a tela toda e o conteúdo fica numa coluna central; login centralizado; Configurações e Perfil viram uma folha central; busca e painel do mapa centralizados |
| a partir de 900 px (desktop) | Início em duas colunas (busca e atalhos à esquerda, ônibus à direita); lista de linhas em colunas; tela da Linha em duas colunas (ocupação e reporte à esquerda, itinerário à direita); no mapa, busca e painel viram cartões flutuantes à esquerda |
| a partir de 1200 px | coluna central um pouco mais larga |

Também há regras para celular deitado (altura até 500 px) no mapa.

## Modo escuro

O tema é guardado em `painel:tema` e aplicado em `<html data-tema="escuro">`. Um script curto no `<head>` do `index.html` aplica o tema salvo antes da primeira pintura; `js/config.js` cuida do interruptor. As cores do tema escuro ficam no bloco "MODO ESCURO" no final de `css/style.css`. No mapa, só a camada de ruas é escurecida (classe `tiles-ruas`); o satélite não muda.

## Como executar

Não precisa instalar nada, mas **use um servidor local** em vez de abrir o arquivo direto (`file:///`): o mapa, a geolocalização e a Web Crypto funcionam melhor em `localhost`/HTTPS.

```bash
cd empty-bus
python -m http.server 8000
# abra http://localhost:8000
```

Requer internet para carregar Leaflet, Font Awesome, Google Fonts e os tiles do mapa (CDNs).

O projeto é um site estático (sem etapa de build), então também funciona publicado como está, por exemplo no Vercel, que serve tudo por HTTPS. Os dados do `localStorage` são separados por endereço: cada URL (produção e cada preview) tem os próprios usuários, favoritos e tema.

## Dados salvos no navegador

| Chave | Conteúdo |
|-------|----------|
| `painel:usuarios` | usuários cadastrados (com hash da senha) |
| `painel:sessao` | sessão atual (`sessionStorage` ou `localStorage`) |
| `painel:perfil:<id>` | telefone, endereço e foto do usuário |
| `painel:linhas-favoritas:<id>` | linhas favoritas do usuário |
| `painel:favoritos:<id>` | paradas favoritas do usuário |
| `painel:relatos:<id>` | voto de lotação do usuário por linha |
| `painel:tema` / `painel:localizacao` | preferências de tema e localização (são do aparelho: valem para todas as contas deste navegador) |

## Observações

- A autenticação é apenas client-side e **não oferece segurança real**; para produção é necessário um backend (trocar `Auth.register()/login()` por chamadas à API).
- Para usar dados reais, substitua `BUSES` (`js/linhas.js`) e `STOPS` (`js/mapa.js`) por chamadas `fetch()`.
- As correções estão sendo feitas **uma de cada vez**, na ordem de gravidade do `error.md`, e cada uma só avança depois de testada. O que já foi corrigido está marcado com ✅ no `error.md`.

## Histórico de versões

| Versão | O que mudou |
|--------|-------------|
| **v0.2.3** | Nova tela **Reportar problema** (Configurações > Suporte), que abre um e-mail pronto para o desenvolvedor; versão do app em um único lugar (`js/versao.js`), usada em "Sobre o app" e nos relatos (antes estava fixa em 1.0.0). |
| **v0.2.4** | Busca por **endereço** no mapa e na Home (`error.md` 1.4): se não houver parada/linha com o texto, o endereço é procurado no Nominatim (OpenStreetMap) na região do Recife; 1 resultado vai direto ao pino, vários viram uma lista para escolher; o popup mostra a parada mais próxima. Uso leve do serviço público: só no Enter, mínimo de 1,1 s entre pedidos, cache e tempo limite de 8 s. |
| **v0.2.5** | A busca de linhas (Início e Linhas) agora também encontra por **destino ou região**: ruas, bairros e pontos do itinerário de cada linha, sem diferenciar maiúsculas/acentos (`error.md` 1.5). |
| v0.2.2 | Favoritos de linhas, relatos de lotação e paradas favoritas passam a ser de cada conta (`error.md` 1.3); dados de antes da atualização migram para o primeiro usuário que entrar. |
| v0.2.1 | Layout responsivo/desktop com `@media`; modo escuro em todas as telas (`error.md` 1.1); atribuição do OpenStreetMap sempre visível acima do painel do mapa (1.2); foco do teclado visível em superfícies claras e na busca do mapa (5.1). |
| v0.2 | Arquivos separados em `index.html`, `css/` e `js/`, com revisão registrada em `error.md` (sem alterações de código). |

## Dependências externas (CDN)

- [Leaflet 1.9.4](https://leafletjs.com/) e tiles do OpenStreetMap / Esri
- [Font Awesome 6.4.0](https://fontawesome.com/)
- [Google Fonts — Inter](https://fonts.google.com/specimen/Inter)
