#!/usr/bin/env python3
"""
Gera nomes novos para as paradas do app a partir do nome da rua onde cada uma está e do sentido em que os ônibus passam.

    "Av. Conselheiro Aguiar, sentido Norte (nº 12)"

O nome original do GTFS NÃO é apagado: `paradas.json` continua igual. Este script só cria `src/data/gtfs/paradas_nomes.json`
e o app mostra o nome novo no lugar do original (o original fica guardado, oculto, e continua servindo para o destino
das linhas e para a busca de linhas). Terminais, estações e pátios (tipo 1) mantêm o nome original, que já é um nome de lugar.

Como funciona (só biblioteca padrão do Python 3, sem instalar nada):
  1. Baixa do OpenStreetMap (Overpass API) as ruas com nome da região das paradas, em quadrados de ~11 km, e guarda cada
     quadrado em scripts/cache_osm/ (se interromper, na próxima vez continua de onde parou).
  2. Para cada parada acha a rua mais próxima (até 100 m); se os ônibus passam num sentido conhecido, prefere a rua
     alinhada com esse sentido (evita escolher a transversal numa esquina).
  3. Sentido: direção em que as linhas seguem na parada (sequência de paradas do itinerário), levada para o eixo da rua
     e escrita como ponto cardeal (Norte, Nordeste, Leste...). Se as linhas passam em sentidos opostos, fica sem sentido.
  4. Numeração: dentro de cada grupo (mesma rua + mesmo sentido) as paradas são numeradas na ordem do percurso (nº 1, 2, 3...),
     então dois nomes nunca são iguais.

Uso:
    python3 scripts/nomear_paradas.py                       # busca tudo e grava src/data/gtfs/paradas_nomes.json
    python3 scripts/nomear_paradas.py --osm ruas.json       # usa um JSON do Overpass que você já baixou (sem rede)
    python3 scripts/nomear_paradas.py --renomear-terminais  # terminais também ganham nome de rua
    (opções: --saida ARQUIVO, --cache PASTA)

Dados de ruas: © colaboradores do OpenStreetMap (ODbL), https://www.openstreetmap.org/copyright
"""
import argparse
import datetime
import json
import math
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PASTA_GTFS = os.path.join(RAIZ, 'src', 'data', 'gtfs')
ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']
TILE = 0.1  # graus (~11 km)
MARGEM = 0.003
CELULA = 0.002  # graus, índice espacial dos trechos de rua
RAIO_MAX = 100.0  # m
FOLGA_ALINHADA = 15.0  # m: rua alinhada com o sentido vence a mais próxima se estiver a menos disso dela
ANGULO_ALINHADA = 35.0  # graus
CLASSES = 'motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|busway|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link'
CARDEAIS = ['Norte', 'Nordeste', 'Leste', 'Sudeste', 'Sul', 'Sudoeste', 'Oeste', 'Noroeste']
ABREV = [('Avenida ', 'Av. '), ('Rodovia ', 'Rod. '), ('Travessa ', 'Tv. '), ('Estrada ', 'Estr. '), ('Praça ', 'Pç. '), ('Alameda ', 'Al. ')]


# ---------- geometria (plano local em metros; a região é pequena) ----------
def plano(lat0):
    return 111320.0 * math.cos(math.radians(lat0)), 110540.0


REF_LAT, REF_LNG = -8.05, -34.9


def xy(lat, lng):
    kx, ky = plano(REF_LAT)
    return (lng - REF_LNG) * kx, (lat - REF_LAT) * ky


def rumo(dx, dy):
    """Rumo em graus (0 = Norte, 90 = Leste) de um vetor (leste, norte)."""
    return (math.degrees(math.atan2(dx, dy)) + 360.0) % 360.0


def diff_angular(a, b):
    d = abs(a - b) % 360.0
    return min(d, 360.0 - d)


def cardeal(graus):
    return CARDEAIS[int(((graus % 360.0) + 22.5) // 45) % 8]


def dist_ponto_segmento(px, py, ax, ay, bx, by):
    vx, vy = bx - ax, by - ay
    t = 0.0 if vx == 0 and vy == 0 else max(0.0, min(1.0, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy)))
    return math.hypot(px - (ax + t * vx), py - (ay + t * vy))


def abreviar(nome):
    nome = re.sub(r'\s+', ' ', nome or '').strip()
    for longo, curto in ABREV:
        if nome.startswith(longo):
            return curto + nome[len(longo):]
    return nome


# ---------- OpenStreetMap ----------
def consulta(s, w, n, e):
    bbox = f'({s:.5f},{w:.5f},{n:.5f},{e:.5f})'
    return ('[out:json][timeout:240];('
            f'way["highway"~"^({CLASSES})$"]["name"]{bbox};'
            f'way["highway"~"^({CLASSES})$"][!"name"]["ref"]{bbox};'
            ');out tags geom;')


def baixar_quadrado(i, j, caixa, pasta, log):
    arq = os.path.join(pasta, f'quadrado_{i}_{j}.json')
    if os.path.exists(arq):
        with open(arq, encoding='utf-8') as f:
            return json.load(f)
    dados = urllib.parse.urlencode({'data': consulta(*caixa)}).encode()
    ultimo = None
    for tentativa in range(6):
        for url in ENDPOINTS:
            try:
                req = urllib.request.Request(url, data=dados, headers={'User-Agent': 'EmptyBus-nomear-paradas/1.0 (projeto escolar)'})
                with urllib.request.urlopen(req, timeout=300) as r:
                    corpo = json.loads(r.read().decode('utf-8'))
                os.makedirs(pasta, exist_ok=True)
                with open(arq, 'w', encoding='utf-8') as f:
                    json.dump(corpo, f)
                return corpo
            except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, OSError) as err:
                ultimo = err
                log(f'   falhou em {url.split("/")[2]}: {err}')
        espera = 15 * (tentativa + 1)
        log(f'   aguardando {espera}s para tentar de novo...')
        time.sleep(espera)
    raise SystemExit(f'Não consegui baixar o quadrado {i},{j}: {ultimo}. Tente de novo mais tarde (o que já baixou fica guardado).')


def baixar_ruas(paradas, pasta, log=print):
    lats = [p[0] for p in paradas.values()]
    lngs = [p[1] for p in paradas.values()]
    s0, n0, w0, e0 = min(lats) - MARGEM, max(lats) + MARGEM, min(lngs) - MARGEM, max(lngs) + MARGEM
    ruas = []
    i = 0
    s = s0
    while s < n0:
        j = 0
        w = w0
        while w < e0:
            caixa = (s, w, min(s + TILE, n0), min(w + TILE, e0))
            # só baixa quadrados que têm parada
            if any(caixa[0] - MARGEM <= p[0] <= caixa[2] + MARGEM and caixa[1] - MARGEM <= p[1] <= caixa[3] + MARGEM for p in paradas.values()):
                log(f'Quadrado {i},{j}...')
                ruas.append(baixar_quadrado(i, j, caixa, pasta, log))
                time.sleep(2)
            w += TILE
            j += 1
        s += TILE
        i += 1
    return ruas


def montar_trechos(respostas):
    """Lista de trechos (nome, ax, ay, bx, by, rumo_do_eixo 0-180) sem repetir vias que cruzam quadrados."""
    vistos = set()
    trechos = []
    for resp in respostas:
        for el in resp.get('elements', []):
            if el.get('type') != 'way' or el.get('id') in vistos:
                continue
            vistos.add(el.get('id'))
            tags = el.get('tags') or {}
            nome = abreviar(tags.get('name') or tags.get('ref') or '')
            geom = el.get('geometry') or []
            if not nome or len(geom) < 2:
                continue
            pts = [xy(g['lat'], g['lon']) for g in geom if 'lat' in g and 'lon' in g]
            for (ax, ay), (bx, by) in zip(pts, pts[1:]):
                if ax == bx and ay == by:
                    continue
                trechos.append((nome, ax, ay, bx, by, rumo(bx - ax, by - ay) % 180.0))
    return trechos


class Indice:
    def __init__(self, trechos):
        self.trechos = trechos
        self.grade = {}
        for k, (_, ax, ay, bx, by, _) in enumerate(trechos):
            for c in self._celulas(min(ax, bx), min(ay, by), max(ax, bx), max(ay, by)):
                self.grade.setdefault(c, []).append(k)

    @staticmethod
    def _celulas(x0, y0, x1, y1):
        kx, ky = plano(REF_LAT)
        cx, cy = CELULA * kx, CELULA * ky
        for i in range(int(math.floor(x0 / cx)), int(math.floor(x1 / cx)) + 1):
            for j in range(int(math.floor(y0 / cy)), int(math.floor(y1 / cy)) + 1):
                yield (i, j)

    def candidatos(self, x, y, raio):
        achados = {}
        for c in self._celulas(x - raio, y - raio, x + raio, y + raio):
            for k in self.grade.get(c, ()):
                if k in achados:
                    continue
                _, ax, ay, bx, by, eixo = self.trechos[k]
                d = dist_ponto_segmento(x, y, ax, ay, bx, by)
                if d <= raio:
                    achados[k] = d
        return [(d, self.trechos[k]) for k, d in achados.items()]


# ---------- sentido dos ônibus ----------
def rumos_por_parada(linhas, paradas):
    """id da parada -> lista de rumos (graus) em que as linhas seguem ali (do trecho anterior ao seguinte do itinerário)."""
    out = {}
    for l in linhas:
        for s in l.get('sentidos', []):
            ids = [i for i in s.get('paradas', []) if i in paradas]
            for k, id_ in enumerate(ids):
                a = k - 1 if k > 0 else k
                b = k + 1 if k < len(ids) - 1 else k
                # alarga o intervalo se as vizinhas estão quase no mesmo ponto
                while True:
                    ax, ay = xy(paradas[ids[a]][0], paradas[ids[a]][1])
                    bx, by = xy(paradas[ids[b]][0], paradas[ids[b]][1])
                    if math.hypot(bx - ax, by - ay) >= 15 or (a == 0 and b == len(ids) - 1):
                        break
                    a = max(0, a - 1)
                    b = min(len(ids) - 1, b + 1)
                if (ax, ay) != (bx, by):
                    out.setdefault(id_, []).append(rumo(bx - ax, by - ay))
    return out


def rumo_medio(rumos):
    """(rumo médio, concordância 0..1). Concordância baixa = linhas em sentidos opostos."""
    if not rumos:
        return None, 0.0
    sx = sum(math.sin(math.radians(r)) for r in rumos)
    sy = sum(math.cos(math.radians(r)) for r in rumos)
    n = len(rumos)
    return rumo(sx, sy), math.hypot(sx, sy) / n


def nomear(paradas, linhas, trechos, renomear_terminais=False):
    """Devolve {id: [rua, sentido|'', n]} para as paradas que têm rua perto."""
    indice = Indice(trechos)
    por_rumo = rumos_por_parada(linhas, paradas)
    achados = {}  # id -> (rua, sentido, direcao_graus, x, y)
    for id_, p in paradas.items():
        if p[3] == 1 and not renomear_terminais:
            continue
        x, y = xy(p[0], p[1])
        cands = indice.candidatos(x, y, RAIO_MAX)
        if not cands:
            continue
        viagem, conc = rumo_medio(por_rumo.get(id_, []))
        if conc < 0.5:
            viagem = None
        melhor = min(cands, key=lambda c: c[0])
        escolha = melhor
        if viagem is not None:
            alinhadas = [c for c in cands if c[0] <= melhor[0] + FOLGA_ALINHADA
                         and min(diff_angular(c[1][5], viagem % 180.0), 180 - diff_angular(c[1][5], viagem % 180.0)) <= ANGULO_ALINHADA]
            if alinhadas:
                escolha = min(alinhadas, key=lambda c: c[0])
        rua = escolha[1][0]
        eixo = escolha[1][5]
        if viagem is None:
            sentido, direcao = '', eixo
        else:
            direcao = eixo if diff_angular(eixo, viagem) <= diff_angular((eixo + 180) % 360, viagem) else (eixo + 180) % 360
            sentido = cardeal(direcao)
        achados[id_] = (rua, sentido, direcao, x, y)
    grupos = {}
    for id_, (rua, sentido, direcao, x, y) in achados.items():
        grupos.setdefault((rua, sentido), []).append((x * math.sin(math.radians(direcao)) + y * math.cos(math.radians(direcao)), id_))
    out = {}
    for (rua, sentido), membros in grupos.items():
        for n, (_, id_) in enumerate(sorted(membros), start=1):
            out[id_] = [rua, sentido, n]
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(description='Gera src/data/gtfs/paradas_nomes.json (nome da rua + sentido + número).')
    ap.add_argument('--saida', default=os.path.join(PASTA_GTFS, 'paradas_nomes.json'))
    ap.add_argument('--cache', default=os.path.join(RAIZ, 'scripts', 'cache_osm'))
    ap.add_argument('--osm', help='JSON do Overpass já baixado (não usa a rede)')
    ap.add_argument('--renomear-terminais', action='store_true')
    a = ap.parse_args(argv)
    with open(os.path.join(PASTA_GTFS, 'paradas.json'), encoding='utf-8') as f:
        paradas = json.load(f)
    with open(os.path.join(PASTA_GTFS, 'linhas.json'), encoding='utf-8') as f:
        linhas = json.load(f)
    if a.osm:
        with open(a.osm, encoding='utf-8') as f:
            respostas = [json.load(f)]
    else:
        respostas = baixar_ruas(paradas, a.cache)
    trechos = montar_trechos(respostas)
    print(f'{len(trechos)} trechos de rua com nome.')
    if not trechos:
        raise SystemExit('Nenhuma rua encontrada: confira a conexão ou o arquivo --osm.')
    nomes = nomear(paradas, linhas, trechos, a.renomear_terminais)
    sem = [i for i in paradas if i not in nomes and paradas[i][3] != 1]
    saida = {'versao': 1, 'fonte': '© colaboradores do OpenStreetMap (ODbL)', 'gerado': datetime.date.today().isoformat(), 'paradas': nomes}
    with open(a.saida, 'w', encoding='utf-8') as f:
        json.dump(saida, f, ensure_ascii=False, separators=(',', ':'))
    com_sentido = sum(1 for v in nomes.values() if v[1])
    print(f'{len(nomes)} de {len(paradas)} paradas nomeadas ({com_sentido} com sentido); {len(sem)} sem rua a até {int(RAIO_MAX)} m ficam com o nome original.')
    print('Gravado em', a.saida)


if __name__ == '__main__':
    sys.exit(main())
