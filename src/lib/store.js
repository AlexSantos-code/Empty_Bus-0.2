/** localStorage seguro (pode lançar erro em modo privado ou com dados do site bloqueados). */
export const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
};
export const THEME_KEY = 'painel:tema';
export const LOC_KEY = 'painel:localizacao';

export const applyTheme = (dark) => {
  document.documentElement.dataset.tema = dark ? 'escuro' : 'claro';
  // a barra do navegador acompanha o fundo do app
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#120c1c' : '#6f10ad');
};
