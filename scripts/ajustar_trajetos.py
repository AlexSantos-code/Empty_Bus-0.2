#!/usr/bin/env python3
"""
Ajusta os traçados das linhas de ônibus às ruas do OpenStreetMap.

O shapes.txt do feed é aproximado (pontos soltos, cantos cortados). Este script manda cada traçado ao serviço
público Valhalla (FOSSGIS) para "encaixar" nas ruas e só troca o original quando o resultado bate com ele.
Metrô e VLT ficam como estão. Rode na raiz do projeto, no seu computador:

    python scripts/ajustar_trajetos.py --linha 2437   # testa uma linha
    python scripts/ajustar_trajetos.py                # todas (uns 20 minutos; pode parar e continuar)

Depois de rodar reduzir_gtfs.py de novo, rode este script outra vez.
Uso educado do serviço: 1 pedido por segundo. Dados das ruas: (c) colaboradores do OpenStreetMap (ODbL).
"""
import argparse
import hashlib
import json
import math
import os
import sys
import time
import urllib.error
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from reduzir_gtfs import TOL, compactar, simplificar  # noqa: E402

SERVICO = os.environ.get('VALHALLA_URL', 'https://valhalla1.openstreetmap.de/trace_route')
INTERVALO = float(os.environ.get('VALHALLA_INTERVALO', '1.1'))
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DADOS = os.path.join(RAIZ, 'src', 'data', 'gtfs')
CACHE = os.path.join(RAIZ, 'scripts', 'cache_osm', 'ajuste_trajetos.json')

KY = 110570
KX = 111320 * math.cos(math.radians(8.05))  # Recife


def descompactar(v):
    pts, la, lo = [], 0, 0
    for i in range(0, len(v) - 1, 2):
        la += v[i]
        lo += v[i + 1]
        pts.append((la / 1e5, lo / 1e5))
    return pts


def metros(pts):
    return [(lo * KX, la * KY) for la, lo in pts]


def comprimento(xy):
    return sum(math.dist(a, b) for a, b in zip(xy, xy[1:]))


def adensar(xy, passo=20):
    out = [xy[0]]
    for a, b in zip(xy, xy[1:]):
        n = max(1, int(math.dist(a, b) // passo))
        out += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(1, n + 1)]
    return out


def distancias(pontos, linha):
    """Distância de cada ponto à linha (em metros), com uma grade para não comparar tudo com tudo."""
    cel = 200
    grade = {}
    for a, b in zip(linha, linha[1:]):
        for i in range(int(min(a[0], b[0]) // cel) - 1, int(max(a[0], b[0]) // cel) + 2):
            for j in range(int(min(a[1], b[1]) // cel) - 1, int(max(a[1], b[1]) // cel) + 2):
                grade.setdefault((i, j), []).append((a, b))
    out = []
    for px, py in pontos:
        melhor = float(cel)  # longe de tudo: conta como 200 m
        for (ax, ay), (bx, by) in grade.get((int(px // cel), int(py // cel)), []):
            dx, dy = bx - ax, by - ay
            den = dx * dx + dy * dy
            t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / den)) if den else 0.0
            melhor = min(melhor, math.hypot(px - ax - t * dx, py - ay - t * dy))
        out.append(melhor)
    return out


def avaliar(original, ajustado):
    """None se o traçado ajustado for aceitável; senão, o motivo da recusa."""
    if len(ajustado) < 2:
        return 'resposta vazia'
    o, a = metros(original), metros(ajustado)
    razao = comprimento(a) / max(1.0, comprimento(o))
    if not 0.9 <= razao <= 1.12:
        return f'comprimento {razao:.2f}x do original (volta ou atalho)'
    for nome, dist in (('falta trecho', distancias(adensar(o), a)), ('rua que não está no original', distancias(adensar(a), o))):
        dist.sort()
        if dist[int(len(dist) * 0.97)] > 35 or dist[-1] > 90:
            return f'{nome} (até {dist[-1]:.0f} m)'
    return None


def decodificar(texto, fator=1e6):
    """Polyline codificada (o Valhalla usa 6 casas)."""
    pts, i, la, lo = [], 0, 0, 0
    while i < len(texto):
        delta = []
        for _ in range(2):
            desloc, valor = 0, 0
            while True:
                b = ord(texto[i]) - 63
                i += 1
                valor |= (b & 0x1F) << desloc
                desloc += 5
                if b < 0x20:
                    break
            delta.append(~(valor >> 1) if valor & 1 else valor >> 1)
        la += delta[0]
        lo += delta[1]
        pts.append((la / fator, lo / fator))
    return pts


def pedir(pts):
    """Traçado encaixado nas ruas; ValueError quando o serviço não consegue casar este traçado."""
    corpo = json.dumps({
        'shape': [{'lat': la, 'lon': lo} for la, lo in pts],
        'costing': 'bus',
        'shape_match': 'map_snap',
        'trace_options': {'search_radius': 35},
    }).encode()
    req = urllib.request.Request(SERVICO, data=corpo, headers={
        'Content-Type': 'application/json',
        'User-Agent': 'EmptyBus-ajuste-de-trajetos/1.0 (etealexsantos@outlook.com)',
        'X-Client-Id': 'emptybus-ajuste',
    })
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            resposta = json.load(r)
    except urllib.error.HTTPError as e:
        if e.code == 400:
            raise ValueError('o serviço não conseguiu casar o traçado') from e
        raise
    if resposta.get('alternates'):
        raise ValueError('o casamento saiu em pedaços')
    out = []
    for perna in resposta['trip']['legs']:
        out += decodificar(perna['shape'])
    return out


def assinatura(v):
    return hashlib.sha1(json.dumps(v).encode()).hexdigest()


def gravar(caminho, dados):
    tmp = caminho + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(dados, f, ensure_ascii=False, separators=(',', ':'))
    os.replace(tmp, caminho)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--linha', help='ajusta só os traçados desta linha (ex.: 2437)')
    ap.add_argument('--dados', default=DADOS, help=argparse.SUPPRESS)
    ap.add_argument('--cache', default=CACHE, help=argparse.SUPPRESS)
    args = ap.parse_args()

    arq = os.path.join(args.dados, 'trajetos.json')
    with open(arq, encoding='utf-8') as f:
        trajetos = json.load(f)
    with open(os.path.join(args.dados, 'linhas.json'), encoding='utf-8') as f:
        linhas = json.load(f)
    linhas = linhas.get('linhas', linhas) if isinstance(linhas, dict) else linhas

    ids = sorted({s['trajeto'] for l in linhas if l['tipo'] == 3 and (not args.linha or l['id'] == args.linha)
                  for s in l['sentidos'] if s.get('trajeto') in trajetos})
    if not ids:
        sys.exit('Nenhum traçado de ônibus para ajustar (confira o número da linha).')

    os.makedirs(os.path.dirname(args.cache), exist_ok=True)
    try:
        with open(args.cache, encoding='utf-8') as f:
            cache = json.load(f)
    except (OSError, ValueError):
        cache = {}  # assinatura do original -> {'v': traçado ajustado} ou {'motivo': recusa}
    prontos = {assinatura(c['v']) for c in cache.values() if 'v' in c}

    trocados, mantidos, recusas, falhas = 0, 0, [], 0
    for n, tid in enumerate(ids, 1):
        chave = assinatura(trajetos[tid])
        if chave in prontos:  # já é o resultado de um ajuste anterior
            mantidos += 1
            continue
        feito = cache.get(chave)
        if feito is None:
            original = descompactar(trajetos[tid])
            try:
                novo = pedir(original)
                motivo = avaliar(original, novo)
                feito = {'motivo': motivo} if motivo else {'v': compactar(simplificar(novo, TOL))}
                falhas = 0
            except ValueError as e:
                feito = {'motivo': str(e)}
                falhas = 0
            except (urllib.error.URLError, OSError, KeyError) as e:
                falhas += 1
                print(f'  {tid}: sem resposta ({e})')
                if falhas >= 5:
                    print('O serviço não está respondendo. Rode de novo mais tarde: o que já foi feito está guardado.')
                    break
                time.sleep(10 * falhas)
                continue
            cache[chave] = feito
            gravar(args.cache, cache)
            time.sleep(INTERVALO)
        if 'v' in feito:
            trajetos[tid] = feito['v']
            prontos.add(assinatura(feito['v']))
            trocados += 1
        else:
            recusas.append((tid, feito['motivo']))
        print(f'[{n}/{len(ids)}] {tid}: {"ajustado" if "v" in feito else "mantido o original - " + feito["motivo"]}')

    if trocados:
        gravar(arq, trajetos)
    print(f'\nAjustados: {trocados} | recusados (ficou o original): {len(recusas)} | já ajustados antes: {mantidos} | total: {len(ids)}')


if __name__ == '__main__':
    main()
