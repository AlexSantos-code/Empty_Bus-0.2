#!/usr/bin/env python3
"""
Reduz o GTFS completo do Grande Recife (dezenas de MB) para JSONs pequenos que o app estático consegue carregar.

Uso:
    python3 scripts/reduzir_gtfs.py <pasta-com-os-.txt-do-gtfs> [pasta-de-saída] [--data AAAAMMDD]
    (saída padrão: src/data/gtfs; a data de referência padrão é hoje)

Horários: só entram os serviços (calendar.txt) vigentes na data de referência. As exceções de calendar_dates.txt
(feriados) das datas de referência em diante viram "calendários especiais" (grupos de datas com os mesmos serviços ativos).

Lê (stdlib apenas, sem dependências): routes, stops, trips, stop_times, shapes, calendar.
Gera:
    linhas.json    uma entrada por linha: nome, empresa, link oficial, e por sentido (0 = ida, 1 = volta):
                   paradas do itinerário principal (ids), trajeto (id), nº de viagens e 1ª/última saída
                   por tipo de dia (util / sab / dom)
    paradas.json   só as paradas que aparecem em algum itinerário principal: id -> [lat, lon, nome, tipo]
                   (nome vazio quando o GTFS só traz o código; tipo 1 = terminal/estação/pátio)
    trajetos.json  traçado (~2 m) de cada itinerário principal: id -> [lat, lon, Δlat, Δlon, ...] em inteiros (graus × 100000)
    resumo.json    contagens e versão do feed (para conferência)
"""
import csv
import datetime
import json
import os
import re
import sys
from urllib.parse import urlsplit, urlunsplit
from collections import Counter, defaultdict

TOL = 0.00002  # tolerância da simplificação do trajeto, em graus (~2 m: a linha do mapa não sai da rua)
DOMINIO_OFICIAL = 'virtual.granderecife.pe.gov.br'


def validar_url_oficial(valor):
    """Aceita somente URL HTTPS absoluta do host oficial, sem credenciais ou porta alternativa."""
    if not isinstance(valor, str) or not valor or valor != valor.strip():
        return None
    if any(ord(char) < 32 or char.isspace() for char in valor):
        return None
    try:
        partes = urlsplit(valor)
        porta = partes.port  # pode lançar ValueError quando a porta é inválida
        if (partes.scheme.lower() != 'https'
                or partes.hostname is None
                or partes.hostname.lower() != DOMINIO_OFICIAL
                or partes.username is not None
                or partes.password is not None
                or porta not in (None, 443)):
            return None
        return urlunsplit(('https', DOMINIO_OFICIAL, partes.path or '/', partes.query, partes.fragment))
    except (TypeError, ValueError):
        return None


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


def compactar(pts):
    """[(lat, lon), ...] -> [lat, lon, Δlat, Δlon, ...] em inteiros (graus × 100000); ver src/lib/shape.js."""
    saida, ant_la, ant_lo = [], 0, 0
    for la, lo in pts:
        a, o = round(la * 1e5), round(lo * 1e5)
        saida += [a - ant_la, o - ant_lo]
        ant_la, ant_lo = a, o
    return saida


SEMANA = ('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday')


def tipo_do_dia(idx):
    """0..6 (segunda..domingo) -> util / sab / dom."""
    return 'util' if idx < 5 else ('sab' if idx == 5 else 'dom')


def servicos(pasta):
    """service_id -> (flags dos 7 dias, início, fim)."""
    return {c['service_id']: ([c[d] == '1' for d in SEMANA], c['start_date'], c['end_date']) for c in ler(pasta, 'calendar.txt')}


def ativos_em(data, srv, excecoes):
    """Conjunto de service_id que rodam numa data (AAAAMMDD), contando as exceções do calendar_dates."""
    idx = datetime.date(int(data[:4]), int(data[4:6]), int(data[6:])).weekday()
    ativos = {sid for sid, (flags, ini, fim) in srv.items() if flags[idx] and ini <= data <= fim}
    for sid, tipo in excecoes.get(data, ()):
        (ativos.add if tipo == '1' else ativos.discard)(sid)
    return ativos


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    args = sys.argv[1:]
    ref = datetime.date.today().strftime('%Y%m%d')
    if '--data' in args:
        i = args.index('--data')
        ref = args[i + 1]
        del args[i:i + 2]
    if not args:
        sys.exit(__doc__)
    pasta = args[0]
    saida = args[1] if len(args) > 1 else os.path.join(os.path.dirname(__file__), '..', 'src', 'data', 'gtfs')
    os.makedirs(saida, exist_ok=True)

    rotas = {r['route_id']: r for r in ler(pasta, 'routes.txt')}
    paradas = {s['stop_id']: s for s in ler(pasta, 'stops.txt')}
    srv = servicos(pasta)
    excecoes = defaultdict(list)  # data -> [(service_id, tipo)]
    for c in ler(pasta, 'calendar_dates.txt'):
        excecoes[c['date']].append((c['service_id'], c['exception_type']))
    # tipos de dia de cada serviço, só para os vigentes na data de referência
    vigentes = {sid: ({tipo_do_dia(i) for i, ok in enumerate(f) if ok} if ini <= ref <= fim else set()) for sid, (f, ini, fim) in srv.items()}
    # calendários especiais: datas (>= referência) com exceção, agrupadas pelo conjunto de serviços ativos
    grupos, calendario = {}, {}
    for data in sorted(d for d in excecoes if d >= ref):
        conj = frozenset(ativos_em(data, srv, excecoes))
        calendario[data] = grupos.setdefault(conj, f'e{len(grupos) + 1}')
    por_grupo = {g: conj for conj, g in grupos.items()}
    print(f'referência {ref}: {sum(1 for v in vigentes.values() if v)} de {len(srv)} serviços vigentes; {len(calendario)} datas especiais em {len(grupos)} grupos')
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
    saidas = defaultdict(lambda: defaultdict(list))  # (rota, sentido) -> service_id -> [segundos]
    for tid, t in viagens.items():
        if tid not in seq:
            continue
        sentido = t['direction_id'] or '0'
        s = tuple(sid for _, sid in sorted(seq[tid]))
        chave = (t['route_id'], sentido)
        padroes[chave][s] += 1
        shapes_do_padrao[(t['route_id'], sentido, s)][t['shape_id']] += 1
        saidas[chave][t['service_id']].append(segundos(primeira_saida[tid]))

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

    urls_oficiais_validas = 0
    urls_oficiais_descartadas = 0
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
                trajetos[sh] = compactar(simp)
            horarios, especiais = {}, {}
            for dia in ('util', 'sab', 'dom'):
                lista = sorted(x for sid, l in saidas[(rid, sentido)].items() if dia in vigentes.get(sid, ()) for x in l)
                if lista:
                    horarios[dia] = {'n': len(lista), 'de': hhmm(lista[0]), 'ate': hhmm(lista[-1])}
            for g, conj in por_grupo.items():
                lista = sorted(x for sid, l in saidas[(rid, sentido)].items() if sid in conj for x in l)
                if lista:
                    especiais[g] = {'n': len(lista), 'de': hhmm(lista[0]), 'ate': hhmm(lista[-1])}
            sentidos.append({
                'sentido': int(sentido),
                'paradas': list(s),
                'trajeto': sh,
                'viagens': sum(padroes[(rid, sentido)].values()),
                'horarios': horarios,
                'especiais': especiais,
            })
        url_original = r.get('route_url') or None
        url_oficial = validar_url_oficial(url_original)
        if url_oficial:
            urls_oficiais_validas += 1
        elif url_original:
            urls_oficiais_descartadas += 1
        linhas.append({
            'id': rid,
            'nome': embelezar(r['route_long_name']),
            'empresa': r['agency_id'],
            'tipo': int(r['route_type']),
            'url': url_oficial,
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
        'fonte': feed.get('feed_publisher_name'), 'gerado_em': ref, 'calendario': calendario,
        'linhas': len(linhas), 'paradas_no_feed': len(paradas), 'paradas_em_itinerarios': len(out_paradas),
        'paradas_com_nome': sum(1 for v in out_paradas.values() if v[2]),
        'empresas': {a['agency_id']: embelezar(a['agency_name']) for a in ler(pasta, 'agency.txt')},
        'trajetos': len(trajetos), 'pontos_trajeto_antes': pontos_antes, 'pontos_trajeto_depois': pontos_depois,
        'links_oficiais_validos': urls_oficiais_validas, 'links_oficiais_descartados': urls_oficiais_descartadas,
    }
    for nome, dados in (('linhas', linhas), ('paradas', out_paradas), ('trajetos', trajetos), ('resumo', resumo)):
        caminho = os.path.join(saida, nome + '.json')
        with open(caminho, 'w', encoding='utf-8') as f:
            json.dump(dados, f, ensure_ascii=False, separators=(',', ':'))
        print(f'{caminho}: {os.path.getsize(caminho) / 1024:.0f} KB')
    print(json.dumps(resumo, ensure_ascii=False, indent=2))
    if urls_oficiais_descartadas:
        print(f'Aviso: {urls_oficiais_descartadas} link(s) route_url foram descartados por não pertencerem ao HTTPS oficial.', file=sys.stderr)


if __name__ == '__main__':
    main()
