import { store } from './store.js';

const profileKey = (u) => `painel:perfil:${u.id}`;

export const readProfile = (u) => {
  try { return JSON.parse(localStorage.getItem(profileKey(u))) || {}; } catch { return {}; }
};
export const writeProfile = (u, p) => store.set(profileKey(u), JSON.stringify(p));

/**
 * Salva nome, telefone e endereço como uma coisa só: ou grava tudo, ou nada muda.
 * O nome fica no cadastro/sessão (updateName) e o resto no perfil; se a segunda gravação falhar, a primeira é desfeita.
 */
export function saveProfile(user, { name, phone, address }, updateName) {
  const prevName = user.name;
  const prevProfile = readProfile(user);

  const renamed = updateName(name);
  if (!renamed.ok) return { ok: false, error: renamed.error, field: 'pf-name' };

  const next = { ...prevProfile, phone, address };
  if (writeProfile(user, next)) return { ok: true, profile: next };

  // Falhou: devolve o nome antigo para não deixar o cadastro pela metade.
  const undone = updateName(prevName);
  return {
    ok: false,
    error: undone.ok
      ? 'Não foi possível salvar neste navegador. Nada foi alterado.'
      : 'Não foi possível salvar e o nome pode ter sido alterado. Confira seu perfil e tente de novo.',
  };
}
