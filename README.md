# Empty-Bus

Protótipo web/mobile (largura máxima de 430 px) para acompanhar linhas de ônibus, ver a lotação em tempo real (simulada) e reportar a ocupação do veículo. Interface em português (BR), centrada no Recife-PE.

> Status: protótipo/demonstração. Todo o dado é mock e fica no navegador (`localStorage`). Veja [`error.md`](error.md) para os problemas identificados e o andamento das correções.
>
> **Versão atual: v0.2.2** · veja o [histórico de versões](#histórico-de-versões).

## Funcionalidades

- **Login e cadastro** com validação, senha com PBKDF2 + salt e opção "Manter conectado".
- **Início:** saudação por horário, busca e os próximos ônibus com tempo de chegada e lotação (Vazio / Moderado / Cheio).
- **Linhas de ônibus:** busca, filtros (Todas / Mais próximos / Favoritos) e favoritar linhas.
- **Detalhe da linha:** ocupação, **reportar lotação**, itinerário e atalho para o mapa.
- **Mapa** (Leaflet + OpenStreetMap): paradas, popup, favoritos, geolocalização, camada ruas/satélite e busca.
- **Configurações e Perfil:** modo escuro, localização, nome, telefone, endereço padrão e foto.
- **Modo escuro** em todas as telas (login, início, linhas, linha, mapa, configurações e perfil), lembrado entre visitas e aplicado antes da primeira pintura, sem piscar.
- **Layout responsivo:** celular, tablet e desktop (veja [Layout responsivo](#layout-responsivo)).
- **Acessibilidade:** contorno de foco do teclado visível em fundos claros e escuros; atribuição do OpenStreetMap sempre visível no mapa.

## Estrutura

```
empty-bus/
├── index.html        # marcação de todas as telas
├── css/
│   └── style.css     # estilos
├── js/
│   ├── auth.js       # cadastro, login e sessão (objeto global Auth)
│   ├── login.js      # tela #login
│   ├── linhas.js     # telas #inicio, #linhas e #linha
│   ├── mapa.js       # tela #mapa (Leaflet)
│   ├── config.js     # telas #config e #perfil
│   └── rotas.js      # roteador por hash entre as telas
├── error.md          # erros e problemas encontrados na revisão
└── README.md
```

A **ordem dos scripts** em `index.html` importa e foi mantida: `auth.js` → Leaflet (CDN) → `login.js` → `linhas.js` → `mapa.js` → `config.js` → `rotas.js`.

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
| **v0.2.2** | Favoritos de linhas, relatos de lotação e paradas favoritas passam a ser de cada conta (`error.md` 1.3); dados de antes da atualização migram para o primeiro usuário que entrar. |
| v0.2.1 | Layout responsivo/desktop com `@media`; modo escuro em todas as telas (`error.md` 1.1); atribuição do OpenStreetMap sempre visível acima do painel do mapa (1.2); foco do teclado visível em superfícies claras e na busca do mapa (5.1). |
| v0.2 | Arquivos separados em `index.html`, `css/` e `js/`, com revisão registrada em `error.md` (sem alterações de código). |

## Dependências externas (CDN)

- [Leaflet 1.9.4](https://leafletjs.com/) e tiles do OpenStreetMap / Esri
- [Font Awesome 6.4.0](https://fontawesome.com/)
- [Google Fonts — Inter](https://fonts.google.com/specimen/Inter)
