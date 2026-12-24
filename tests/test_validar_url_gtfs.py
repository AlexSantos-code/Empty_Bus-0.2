import importlib.util
import unittest
import json
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / 'scripts' / 'reduzir_gtfs.py'
SPEC = importlib.util.spec_from_file_location('reduzir_gtfs', SCRIPT)
MOD = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MOD)


class ValidarUrlOficialTests(unittest.TestCase):
    def test_aceita_https_oficial(self):
        self.assertEqual(
            MOD.validar_url_oficial('https://virtual.granderecife.pe.gov.br/rumo/?codigo-linha=001'),
            'https://virtual.granderecife.pe.gov.br/rumo/?codigo-linha=001',
        )

    def test_normaliza_host_e_porta_padrao(self):
        self.assertEqual(
            MOD.validar_url_oficial('HTTPS://VIRTUAL.GRANDERECIFE.PE.GOV.BR:443/rumo/'),
            'https://virtual.granderecife.pe.gov.br/rumo/',
        )

    def test_rejeita_http(self):
        self.assertIsNone(MOD.validar_url_oficial('http://virtual.granderecife.pe.gov.br/'))

    def test_rejeita_host_parecido(self):
        self.assertIsNone(MOD.validar_url_oficial('https://virtual.granderecife.pe.gov.br.evil.example/'))

    def test_rejeita_subdominio_nao_autorizado(self):
        self.assertIsNone(MOD.validar_url_oficial('https://sub.virtual.granderecife.pe.gov.br/'))

    def test_rejeita_credenciais(self):
        self.assertIsNone(MOD.validar_url_oficial('https://user@virtual.granderecife.pe.gov.br/'))

    def test_rejeita_porta_alternativa(self):
        self.assertIsNone(MOD.validar_url_oficial('https://virtual.granderecife.pe.gov.br:8443/'))

    def test_rejeita_url_relativa(self):
        self.assertIsNone(MOD.validar_url_oficial('/rumo/'))

    def test_rejeita_espacos(self):
        self.assertIsNone(MOD.validar_url_oficial('https://virtual.granderecife.pe.gov.br/ caminho'))

    def test_preserva_links_oficiais_do_feed_atual(self):
        dados = json.loads((SCRIPT.parents[1] / 'src' / 'data' / 'gtfs' / 'linhas.json').read_text(encoding='utf-8'))
        links = [linha['url'] for linha in dados if linha.get('url')]
        self.assertEqual(len(dados), 400)
        self.assertEqual(len(links), 395)
        self.assertTrue(all(MOD.validar_url_oficial(url) == url for url in links))

    def test_rejeita_valor_vazio_ou_ausente(self):
        self.assertIsNone(MOD.validar_url_oficial(None))
        self.assertIsNone(MOD.validar_url_oficial(''))


if __name__ == '__main__':
    unittest.main()
