import { createClient } from '@supabase/supabase-js';

/**
 * Cliente Supabase (único ponto de contato com o backend).
 * URL e chave vêm de variáveis de ambiente do Vite (VITE_SUPABASE_URL e VITE_SUPABASE_KEY): valores públicos
 * por natureza. A chave service_role NUNCA entra no app nem no repositório.
 */
const URL_ENV = import.meta.env.VITE_SUPABASE_URL;
const KEY_ENV = import.meta.env.VITE_SUPABASE_KEY;

/** Só aceita https://<projeto>.supabase.co (a CSP também só libera esse domínio). */
const validUrl = (u) => {
  try {
    const p = new URL(u);
    return p.protocol === 'https:' && p.hostname.endsWith('.supabase.co') && !p.username && !p.password;
  } catch {
    return false;
  }
};

export const BACKEND_OK = validUrl(URL_ENV) && typeof KEY_ENV === 'string' && KEY_ENV.length > 20;

/** Chave sob a qual o supabase-js guarda a sessão. */
export const SESSION_KEY = 'painel:supabase';

let remember = true;
/** "Manter conectado": sim -> localStorage; não -> sessionStorage (some ao fechar a aba). */
export const setRemember = (value) => { remember = !!value; };

// Armazenamento da sessão: a sessão fica onde já estiver; uma sessão nova vai para onde "remember" mandar.
const storage = {
  getItem(k) {
    try { return sessionStorage.getItem(k) ?? localStorage.getItem(k); } catch { return null; }
  },
  setItem(k, v) {
    try {
      // o verificador PKCE precisa existir na aba aberta pelo link do e-mail: vai sempre para o localStorage
      const useLocal = k.endsWith('-code-verifier') ? true
        : sessionStorage.getItem(k) !== null ? false : localStorage.getItem(k) !== null ? true : remember;
      (useLocal ? localStorage : sessionStorage).setItem(k, v);
      (useLocal ? sessionStorage : localStorage).removeItem(k);
    } catch { /* navegador sem armazenamento: a sessão vale só até recarregar */ }
  },
  removeItem(k) {
    try { sessionStorage.removeItem(k); localStorage.removeItem(k); } catch { /* ignora */ }
  },
};
export const clearStoredSession = () => storage.removeItem(SESSION_KEY);
/** Há uma sessão guardada neste aparelho (mesmo que o servidor não tenha respondido agora)? */
export const hasStoredSession = () => storage.getItem(SESSION_KEY) !== null;
/** Tira a sessão guardada antes de um novo login e devolve como recolocá-la se o servidor não responder. */
export const detachStoredSession = () => {
  let raw = null;
  let area = null;
  try {
    area = [sessionStorage, localStorage].find((a) => a.getItem(SESSION_KEY) !== null) || null;
    raw = area?.getItem(SESSION_KEY) ?? null;
  } catch { /* sem armazenamento */ }
  clearStoredSession();
  return () => {
    try { if (raw !== null) area.setItem(SESSION_KEY, raw); } catch { /* ignora */ }
  };
};
/** Ao sair: apaga também os verificadores PKCE que sobraram de pedidos de e-mail não concluídos. */
export const clearAuthLeftovers = () => {
  try {
    for (const area of [localStorage, sessionStorage]) {
      Object.keys(area).filter((k) => k.startsWith(`${SESSION_KEY}-`)).forEach((k) => area.removeItem(k));
    }
  } catch { /* ignora */ }
  storage.removeItem(SESSION_KEY);
};

export const supabase = BACKEND_OK
  ? createClient(URL_ENV, KEY_ENV, {
      auth: {
        flowType: 'pkce', // links de e-mail voltam com ?code=..., sem tokens na URL (o app usa rotas por #)
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage,
        storageKey: SESSION_KEY,
      },
    })
  : null;
