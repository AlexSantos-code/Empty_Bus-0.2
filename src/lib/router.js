import { useSyncExternalStore } from 'react';

/**
 * Roteador por hash (as URLs continuam as mesmas da v0.2: #inicio, #linhas?filtro=fav, #linha?linha=201,
 * #mapa?q=..., #config, #perfil, #reportar, #login).
 */
const hashName = (url) => (url.includes('#') ? url.split('#')[1].split('?')[0] : '');
const hashFull = (url) => (url.includes('#') ? `#${url.split('#')[1]}` : '');

// Telas de onde o usuário veio (guardadas por um ouvinte registrado antes dos do React).
let previousHash = '';
const trail = []; // caminho até a tela atual, para os botões Voltar de linha e mapa
let backing = false; // true quando a troca de tela vem de um botão Voltar do app (o Voltar do navegador conta como navegação comum)
if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', (e) => {
    previousHash = hashFull(e.oldURL);
    // Voltar desempilha; qualquer outra navegação empilha a tela de onde saiu (linha <-> mapa não entra em círculo).
    if (backing && trail[trail.length - 1] === hashFull(e.newURL)) trail.pop();
    else trail.push(previousHash);
    backing = false;
    if (trail.length > 30) trail.shift();
  });
}

const subscribe = (cb) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};
const getHash = () => window.location.hash;

export function useRoute() {
  const hash = useSyncExternalStore(subscribe, getHash);
  const [name, query = ''] = hash.slice(1).split('?');
  return { name, query, params: new URLSearchParams(query) };
}

/** Rota anterior completa (ex.: "#config"); vazio se a página foi aberta direto. */
export const getPreviousHash = () => previousHash;
export const getPreviousName = () => hashName(previousHash || '');
/** Os links de Voltar do app chamam isto no clique, para a tela anterior sair do caminho em vez de entrar de novo. */
export const markBack = () => { backing = true; setTimeout(() => { backing = false; }, 600); };

/** Destino do botão Voltar: a tela de onde o usuário veio, se for uma das aceitas; senão, o padrão. */
export function getBackHash(accepted, fallback) {
  const last = trail[trail.length - 1] || '';
  const name = hashName(last);
  if (!accepted.includes(name)) return fallback;
  // as listas voltam sem filtro na URL (o filtro é da visita); as demais telas voltam com a busca/linha que tinham
  return name === 'inicio' || name === 'linhas' ? `#${name}` : last;
}

export const navigate = (hash) => { window.location.href = hash; };
export const redirect = (hash) => window.location.replace(hash);
