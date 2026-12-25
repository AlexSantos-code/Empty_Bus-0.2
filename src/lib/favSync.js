import * as Auth from './auth.js';
import * as Cloud from './cloud.js';

/**
 * Sincroniza um conjunto de favoritos (linhas ou paradas) entre este navegador e a conta.
 * O servidor é a fonte da verdade; o armazenamento local (<base>:<id>) é só cópia para abrir rápido e funcionar sem rede.
 * Na primeira vez em que a conta sincroniza neste navegador, o que já estava só aqui sobe para a conta (uma vez só:
 * depois disso, um favorito removido em outro aparelho não "volta"). Devolve o conjunto final, ou null se não deu para falar com o servidor.
 */
export async function syncSet({ kind, userId, base }) {
  const server = await Cloud.listSet(kind);
  if (!server.ok) return null;
  const merged = new Set(server.data);

  const flag = `${base}:sync`;
  if (!Auth.readUserData(flag, false)) {
    const local = Auth.readUserData(base, []);
    const pending = (Array.isArray(local) ? local.map(String) : []).filter((id) => Cloud.validId(id) && !merged.has(id));
    if (pending.length) {
      const sent = await Cloud.addToSet(kind, userId, pending);
      if (!sent.ok) return null; // tenta de novo na próxima vez; nada foi perdido
      pending.forEach((id) => merged.add(id));
    }
    Auth.writeUserData(flag, true);
  }
  Auth.writeUserData(base, [...merged]);
  return merged;
}

/** Fila de gravações: duas ações seguidas no mesmo favorito chegam ao servidor na ordem em que foram feitas. */
export function makeQueue() {
  let tail = Promise.resolve();
  return (task) => {
    const run = tail.then(task, task);
    tail = run.catch(() => {});
    return run;
  };
}
