#!/usr/bin/env python3
"""
Reduz o GTFS completo do Grande Recife (dezenas de MB) para JSONs pequenos que o app estático consegue carregar.

Uso:
    python3 scripts/reduzir_gtfs.py <pasta-com-os-.txt-do-gtfs> [pasta-de-saída]
    (saída padrão: src/data/gtfs)

Lê (stdlib apenas, sem dependências): routes, stops, trips, stop_times, shapes, calendar.
Gera:
    linhas.json    uma entrada por linha: nome, empresa, link oficial, e por sentido (0 = ida, 1 = volta):
                   paradas do itinerário principal (ids), trajeto (id), nº de viagens e 1ª/última saída
                   por tipo de dia (util / sab / dom)
    paradas.json   só as paradas que aparecem em algum itinerário principal: id -> [lat, lon, nome, tipo]
                   (nome vazio quando o GTFS só traz o código; tipo 1 = terminal/estação/pátio)
    trajetos.json  traçado simplificado (~10 m) de cada itinerário principal: id -> [[lat, lon], ...]
    resumo.json    contagens e versão do feed (para conferência)
"""
import csv
import json
import os
import re
import sys
from collections import Counter, defaultdict

TOL = 0.0001  # tolerância da simplificação do trajeto, em graus (~11 m)


def ler(pasta, nome):
    with open(os.path.join(pasta, nome), encoding='utf-8-sig', newline='') as f:
        yield from csv.DictReader(f)


MINUSCULAS = {'da', 'de', 'do', 'das', 'dos', 'e', 'a', 'o', 'em', 'na', 'no', 'nas', 'nos'}
SIGLAS = {'ti', 'tp', 'cdu', 'pcr', 'imip', 'ceasa', 'ufpe', 'aacd', 'ur', 'br', 'pe', 'csr', 'cax', 'ii', 'iii', 'iv', 'vi', 'vii', 'viii'}


def embelezar(texto):
    """O GTFS vem com 'Ti Joana Bezerra', 'Ponte Dos Carvalhos', 'Curado Ii': ajusta siglas e conectivos."""
    palavras = ' '.join((texto or '').split()).split(' ')
    saida = []
    for i, w in enumerate(palavras):
        abre = re.match(r'^[(\[]*', w).group(0)
        resto = w[len(abre):]
        fecha = re.search(r'[)\],.;]*$', resto).group(0)
        nucleo = resto[:len(resto) - len(fecha)] if fecha else resto
        baixo = nucleo.lower()
        if re.fullmatch(r'(pe|br|ur)-\d+', baixo) or baixo in SIGLAS and baixo not in ('i',):
            nucleo = nucleo.upper()
        elif i > 0 and baixo in MINUSCULAS and abre == '':
            nucleo = baixo
        saida.append(abre + nucleo + fecha)
    return ' '.join(saida)


def limpar_nome(nome, stop_id):
    """Tira o ' - <código>' do fim, espaços sobrando e devolve '' se o GTFS só traz o código."""
    n = ' '.join((nome or '').split())
    n = re.sub(r'\s*-\s*' + re.escape(stop_id) + r'$', '', n).strip()
    return '' if n == stop_id else embelezar(n)


def segundos(hhmmss):
    h, m, s = hhmmss.split(':')
    return int(h) * 3600 + int(m) * 60 + int(s)


def hhmm(seg):
    # sem dar a volta em 24 h: viagens depois da meia-noite saem como 24:30, 25:10... (o app sabe tratar)
    return f'{seg // 3600:02d}:{(seg % 3600) // 60:02d}'


def simplificar(pts, tol):
    """Douglas-Peucker iterativo (sem recursão, trajetos têm milhares de pontos)."""
    if len(pts) < 3:
        return pts
    manter = [False] * len(pts)
    manter[0] = manter[-1] = True
    pilha = [(0, len(pts) - 1)]
    while pilha:
        a, b = pilha.pop()
        (ay, ax), (by, bx) = pts[a], pts[b]
        dx, dy = bx - ax, by - ay
        den = dx * dx + dy * dy
        melhor, idx = -1.0, -1
        for i in range(a + 1, b):
            py, px = pts[i]
            if den == 0:
                d = ((px - ax) ** 2 + (py - ay) ** 2) ** 0.5
            else:
                t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / den))
                d = ((px - (ax + t * dx)) ** 2 + (py - (ay + t * dy)) ** 2) ** 0.5
            if d > melhor:
                melhor, idx = d, i
        if melhor > tol:
            manter[idx] = True
            pilha.append((a, idx))
            pilha.append((idx, b))
    return [p for p, k in zip(pts, manter) if k]


def tipos_de_dia(pasta):
    """service_id -> conjunto de tipos de dia em que roda (util / sab / dom)."""
    saida = {}
    for c in ler(pasta, 'calendar.txt'):
        t = set()
        if any(c[d] == '1' for d in ('monday', 'tuesday', 'wednesday', 'thursday', 'friday')):
            t.add('util')
        if c['saturday'] == '1':
            t.add('sab')
        if c['sunday'] == '1':
            t.add('dom')
        saida[c['service_id']] = t
    return saida


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    pasta = sys.argv[1]
    saida = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), '..', 'src', 'data', 'gtfs')
    os.makedirs(saida, exist_ok=True)

    rotas = {r['route_id']: r for r in ler(pasta, 'routes.txt')}
    paradas = {s['stop_id']: s for s in ler(pasta, 'stops.txt')}
    dias = tipos_de_dia(pasta)
    viagens = {t['trip_id']: t for t in ler(pasta, 'trips.txt')}
    print(f'{len(rotas)} linhas, {len(paradas)} paradas, {len(viagens)} viagens')

    # stop_times (o arquivo grande): uma passada, guardando só sequência de paradas e saída da 1ª parada por viagem
    seq = defaultdict(list)
    primeira_saida = {}
    for r in ler(pasta, 'stop_times.txt'):
        t = r['trip_id']
        seq[t].append((int(r['stop_sequence']), r['stop_id']))
        if r['stop_sequence'] == '1' or t not in primeira_saida:
            primeira_saida[t] = r['departure_time']
    print(f'{len(seq)} viagens com horários')

    # padrão principal (sequência de paradas mais frequente) por linha + sentido
    padroes = defaultdict(Counter)       # (rota, sentido) -> Counter(sequência)
    shapes_do_padrao = defaultdict(Counter)  # (rota, sentido, sequência) -> Counter(shape_id)
    resumo_viagens = defaultdict(lambda: defaultdict(list))  # (rota, sentido) -> dia -> [segundos]
    for tid, t in viagens.items():
        if tid not in seq:
            continue
        sentido = t['direction_id'] or '0'
        s = tuple(sid for _, sid in sorted(seq[tid]))
        chave = (t['route_id'], sentido)
        padroes[chave][s] += 1
        shapes_do_padrao[(t['route_id'], sentido, s)][t['shape_id']] += 1
        for dia in dias.get(t['service_id'], ()):
            resumo_viagens[chave][dia].append(segundos(primeira_saida[tid]))

    linhas, usadas, trajetos = [], set(), {}
    pontos_antes = pontos_depois = 0
    # pontos dos trajetos necessários
    shape_ids = set()
    escolhido = {}
    for (rid, sentido), cont in padroes.items():
        s, _ = cont.most_common(1)[0]
        sh = shapes_do_padrao[(rid, sentido, s)].most_common(1)[0][0]
        escolhido[(rid, sentido)] = (s, sh)
        shape_ids.add(sh)
    pts = defaultdict(list)
    for r in ler(pasta, 'shapes.txt'):
        if r['shape_id'] in shape_ids:
            pts[r['shape_id']].append((int(r['shape_pt_sequence']), float(r['shape_pt_lat']), float(r['shape_pt_lon'])))

    for rid in sorted(rotas, key=lambda x: (not x.isdigit(), x)):
        r = rotas[rid]
        sentidos = []
        for sentido in ('0', '1'):
            if (rid, sentido) not in escolhido:
                continue
            s, sh = escolhido[(rid, sentido)]
            usadas.update(s)
            if sh not in trajetos:
                lista = [(la, lo) for _, la, lo in sorted(pts[sh])]
                pontos_antes += len(lista)
                simp = simplificar(lista, TOL)
                pontos_depois += len(simp)
                trajetos[sh] = [[round(la, 5), round(lo, 5)] for la, lo in simp]
            horarios = {}
            for dia, lista in resumo_viagens[(rid, sentido)].items():
                lista.sort()
                horarios[dia] = {'n': len(lista), 'de': hhmm(lista[0]), 'ate': hhmm(lista[-1])}
            sentidos.append({
                'sentido': int(sentido),
                'paradas': list(s),
                'trajeto': sh,
                'viagens': sum(padroes[(rid, sentido)].values()),
                'horarios': horarios,
            })
        linhas.append({
            'id': rid,
            'nome': embelezar(r['route_long_name']),
            'empresa': r['agency_id'],
            'tipo': int(r['route_type']),
            'url': r['route_url'] or None,
            'sentidos': sentidos,
        })

    out_paradas = {}
    for sid in sorted(usadas):
        p = paradas[sid]
        nome = limpar_nome(p['stop_name'], sid)
        # tipo 1 = terminal/estação (no GTFS os terminais aparecem como paradas-filhas: 'TI Joana Bezerra - Embarque 01')
        terminal = 1 if re.match(r'^(TI|TP|Terminal|Estação|Pátio|Ponto de Retorno)\b', nome) else 0
        out_paradas[sid] = [round(float(p['stop_lat']), 5), round(float(p['stop_lon']), 5), nome, terminal]

    feed = next(ler(pasta, 'feed_info.txt'), {})
    resumo = {
        'feed_versao': feed.get('feed_version'), 'feed_inicio': feed.get('feed_start_date'), 'feed_fim': feed.get('feed_end_date'),
        'fonte': feed.get('feed_publisher_name'),
        'linhas': len(linhas), 'paradas_no_feed': len(paradas), 'paradas_em_itinerarios': len(out_paradas),
        'paradas_com_nome': sum(1 for v in out_paradas.values() if v[2]),
        'empresas': {a['agency_id']: embelezar(a['agency_name']) for a in ler(pasta, 'agency.txt')},
        'trajetos': len(trajetos), 'pontos_trajeto_antes': pontos_antes, 'pontos_trajeto_depois': pontos_depois,
    }
    for nome, dados in (('linhas', linhas), ('paradas', out_paradas), ('trajetos', trajetos), ('resumo', resumo)):
        caminho = os.path.join(saida, nome + '.json')
        with open(caminho, 'w', encoding='utf-8') as f:
            json.dump(dados, f, ensure_ascii=False, separators=(',', ':'))
        print(f'{caminho}: {os.path.getsize(caminho) / 1024:.0f} KB')
    print(json.dumps(resumo, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
