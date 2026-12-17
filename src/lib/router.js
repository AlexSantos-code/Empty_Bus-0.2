import { useSyncExternalStore } from 'react';

/**
 * Roteador por hash (as URLs continuam as mesmas da v0.2: #inicio, #linhas?filtro=fav, #linha?linha=201,
 * #mapa?q=..., #config, #perfil, #reportar, #login).
 */
const hashName = (url) => (url.includes('#') ? url.split('#')[1].split('?')[0] : '');
const hashFull = (url) => (url.includes('#') ? `#${url.split('#')[1]}` : '');

// Telas de onde o usuário veio (guardadas por um ouvinte registrado antes dos do React).
let previousHash = '';
let cameFromList = '#linhas'; // última entre #inicio e #linhas (botão Voltar da tela da linha)
if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', (e) => {
    previousHash = hashFull(e.oldURL);
    const old = `#${hashName(e.oldURL)}`;
    if (old === '#inicio' || old === '#linhas') cameFromList = old;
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
export const getCameFromList = () => cameFromList;

export const navigate = (hash) => { window.location.href = hash; };
export const redirect = (hash) => window.location.replace(hash);
