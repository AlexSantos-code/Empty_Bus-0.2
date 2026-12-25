import { store } from './store.js';

const profileKey = (u) => `painel:perfil:${u.id}`;

/** Dados locais do perfil (por enquanto só a foto; o nome fica na conta). */
export const readProfile = (u) => {
  try { return JSON.parse(localStorage.getItem(profileKey(u))) || {}; } catch { return {}; }
};
export const writeProfile = (u, p) => store.set(profileKey(u), JSON.stringify(p));
