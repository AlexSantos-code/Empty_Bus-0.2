import importlib.util
import json
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / 'scripts' / 'nomear_paradas.py'
SPEC = importlib.util.spec_from_file_location('nomear_paradas', SCRIPT)
MOD = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MOD)

# 0,0001 grau de latitude ~ 11 m; de longitude ~ 11 m
AV = {'type': 'way', 'id': 1, 'tags': {'name': 'Avenida Teste'},
      'geometry': [{'lat': -8.060, 'lon': -34.9000}, {'lat': -8.040, 'lon': -34.9000}]}  # Norte-Sul
TRANS = {'type': 'way', 'id': 2, 'tags': {'name': 'Rua Transversal'},
         'geometry': [{'lat': -8.0500, 'lon': -34.9100}, {'lat': -8.0500, 'lon': -34.8900}]}  # Leste-Oeste
RESP = [{'elements': [AV, TRANS, AV]}]  # AV repetida de propósito (quadrados vizinhos)


def parada(lat, lng, nome='', tipo=0):
    return [lat, lng, nome, tipo]


def linha(*sentidos):
    return {'id': 'X', 'sentidos': [{'sentido': i, 'paradas': ids} for i, ids in enumerate(sentidos)]}


class NomearTests(unittest.TestCase):
    def rodar(self, paradas, linhas, **kw):
        return MOD.nomear(paradas, linhas, MOD.montar_trechos(RESP), **kw)

    def test_rua_sentido_e_numeracao_na_ordem_do_percurso(self):
        # lado leste da avenida (~11 m), ônibus indo para o Norte; ids fora de ordem de propósito
        p = {'c': parada(-8.0450, -34.8999), 'a': parada(-8.0560, -34.8999), 'b': parada(-8.0520, -34.8999)}
        r = self.rodar(p, [linha(['a', 'b', 'c'])])
        self.assertEqual(r['a'], ['Av. Teste', 'Norte', 1])
        self.assertEqual(r['b'], ['Av. Teste', 'Norte', 2])
        self.assertEqual(r['c'], ['Av. Teste', 'Norte', 3])

    def test_sentido_oposto_vira_outro_grupo_e_numeracao_segue_o_percurso(self):
        p = {'n1': parada(-8.0550, -34.8999), 'n2': parada(-8.0450, -34.8999),
             's1': parada(-8.0450, -34.9001), 's2': parada(-8.0550, -34.9001)}
        r = self.rodar(p, [linha(['n1', 'n2'], ['s1', 's2'])])
        self.assertEqual([r['n1'][1], r['s1'][1]], ['Norte', 'Sul'])
        # no sentido Sul o percurso começa mais ao norte
        self.assertEqual((r['s1'][2], r['s2'][2]), (1, 2))
        self.assertEqual((r['n1'][2], r['n2'][2]), (1, 2))

    def test_nomes_sao_unicos(self):
        p = {str(i): parada(-8.058 + i * 0.001, -34.8999) for i in range(15)}
        r = self.rodar(p, [linha([str(i) for i in range(15)])])
        nomes = {(v[0], v[1], v[2]) for v in r.values()}
        self.assertEqual(len(nomes), 15)

    def test_prefere_a_rua_alinhada_com_o_sentido_na_esquina(self):
        # 3 m da Transversal, ~11 m da Avenida; o ônibus segue para o Norte (ao longo da Avenida)
        p = {'e': parada(-8.05003, -34.8999), 'a': parada(-8.0560, -34.8999)}
        r = self.rodar(p, [linha(['a', 'e'])])
        self.assertEqual(r['e'][0], 'Av. Teste')
        # sem informação de sentido vale a mais próxima
        r2 = self.rodar({'e': parada(-8.05003, -34.8999)}, [])
        self.assertEqual(r2['e'][0], 'Rua Transversal')
        self.assertEqual(r2['e'][1], '')

    def test_linhas_em_sentidos_opostos_na_mesma_parada_ficam_sem_sentido(self):
        p = {'a': parada(-8.0560, -34.8999), 'b': parada(-8.0520, -34.8999), 'c': parada(-8.0480, -34.8999)}
        r = self.rodar(p, [linha(['a', 'b', 'c']), linha(['c', 'b', 'a'])])
        self.assertEqual(r['b'][1], '')

    def test_parada_longe_de_rua_nao_recebe_nome(self):
        r = self.rodar({'x': parada(-8.0300, -34.8500)}, [])
        self.assertNotIn('x', r)

    def test_terminal_mantem_o_nome_original_por_padrao(self):
        p = {'t': parada(-8.0450, -34.8999, 'Terminal Teste', 1)}
        self.assertNotIn('t', self.rodar(p, []))
        self.assertIn('t', self.rodar(p, [], renomear_terminais=True))

    def test_cardeais_e_abreviacoes(self):
        self.assertEqual([MOD.cardeal(g) for g in (0, 44, 90, 135, 180, 225, 270, 315, 359)],
                         ['Norte', 'Nordeste', 'Leste', 'Sudeste', 'Sul', 'Sudoeste', 'Oeste', 'Noroeste', 'Norte'])
        self.assertEqual(MOD.abreviar('Avenida   Conselheiro Aguiar'), 'Av. Conselheiro Aguiar')
        self.assertEqual(MOD.abreviar('Rua do Futuro'), 'Rua do Futuro')

    def test_via_sem_nome_usa_ref(self):
        resp = [{'elements': [{'type': 'way', 'id': 9, 'tags': {'ref': 'BR-101'},
                               'geometry': [{'lat': -8.06, 'lon': -34.95}, {'lat': -8.04, 'lon': -34.95}]}]}]
        t = MOD.montar_trechos(resp)
        self.assertEqual(t[0][0], 'BR-101')

    def test_consulta_overpass_bem_formada(self):
        q = MOD.consulta(-8.1, -35.0, -8.0, -34.9)
        self.assertIn('[out:json]', q)
        self.assertIn('out tags geom;', q)
        self.assertTrue(q.count('(') >= 3)


if __name__ == '__main__':
    unittest.main()
