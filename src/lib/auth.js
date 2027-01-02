/**
 * Empty-Bus - autenticação (cadastro, login, recuperação de senha, sessão) pelo Supabase Auth.
 *
 * As senhas nunca passam por aqui além do envio HTTPS ao Supabase, que guarda só o hash.
 * A interface continua usando uma leitura síncrona (currentUser): o usuário fica numa variável do módulo,
 * preenchida por init() antes da primeira tela e mantida por onAuthStateChange.
 * Quem usa na interface é o AuthProvider (src/lib/AuthContext.jsx).
 */
import * as Cloud from './cloud.js';
import { BACKEND_OK, clearAuthLeftovers, detachStoredSession, hasStoredSession, setRemember, supabase } from './supabase.js';

export const HOME_PAGE = '#inicio';
export { BACKEND_OK };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

// ---------- Estado em memória ----------
let user = null;
let recovery = false; // true enquanto o usuário veio de um link "esqueci a senha" e ainda não definiu a nova senha
let notice = ''; // aviso único para a tela de login (ex.: link inválido)
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn());

/** Só aceita um usuário com id/e-mail em texto; o nome vem do cadastro (ou do começo do e-mail). */
function toUser(raw) {
  if (!raw || typeof raw.id !== 'string' || typeof raw.email !== 'string' || !raw.id || !raw.email) return null;
  const name = typeof raw.user_metadata?.name === 'string' ? raw.user_metadata.name.trim() : '';
  return { id: raw.id, name: name || raw.email.split('@')[0], email: raw.email };
}
function setUser(raw) {
  const next = toUser(raw);
  const same = (!next && !user) || (next && user && next.id === user.id && next.name === user.name && next.email === user.email);
  if (same) return;
  user = next;
  emit();
}
// A marca fica no aparelho (só o id da conta): recarregar ou reabrir não pula a tela de nova senha.
const RECOVERY_KEY = 'painel:recuperacao';
const readRecovery = () => { try { return localStorage.getItem(RECOVERY_KEY); } catch { return null; } };
function setRecovery(value, userId) {
  try {
    if (!value) localStorage.removeItem(RECOVERY_KEY);
    else if (userId) localStorage.setItem(RECOVERY_KEY, userId);
  } catch { /* sem armazenamento: vale só em memória */ }
  if (recovery === value) return;
  recovery = value;
  emit();
}

export const currentUser = () => user;
export const isRecovery = () => recovery;
export const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
/** Devolve o aviso pendente (uma vez só). */
export function takeNotice() {
  const n = notice;
  notice = '';
  return n;
}

// ---------- Mensagens de erro (sem revelar se um e-mail existe) ----------
const NET_MSG = 'Sem conexão com o servidor. Verifique a internet e tente de novo.';
const RATE_MSG = 'Muitas tentativas. Aguarde alguns minutos e tente de novo.';
const GENERIC_MSG = 'Não foi possível concluir agora. Tente novamente em instantes.';
const looksOffline = (e) => e instanceof TypeError || /fetch|network|failed to/i.test(e?.message || ''); // erros do banco/storage não trazem status
const isNetwork = (e) => !e?.status || e.name === 'AuthRetryableFetchError';
const isRate = (e) => e?.status === 429 || /rate_limit/.test(e?.code || '');

function formError(e) {
  if (isNetwork(e)) return NET_MSG;
  if (isRate(e)) return RATE_MSG;
  return GENERIC_MSG;
}

// ---------- Validação ----------
export function validatePassword(password) {
  if (!password || password.length < 8) return 'A senha deve ter pelo menos 8 caracteres.';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'Use letras e números na senha.';
  return '';
}

function validateRegistration({ name, email, password, confirm }) {
  const errors = {};
  if (!String(name || '').trim() || String(name).trim().length < 2)
    errors.name = 'Informe seu nome (mínimo 2 letras).';
  else if (String(name).trim().length > 80) errors.name = 'O nome pode ter no máximo 80 letras.';
  if (!EMAIL_RE.test(normalizeEmail(email))) errors.email = 'Informe um e-mail válido.';
  const pw = validatePassword(password);
  if (pw) errors.password = pw;
  if (password !== confirm) errors.confirm = 'As senhas não coincidem.';
  return errors;
}

const noBackend = { ok: false, errors: { form: 'O servidor de contas não está configurado neste ambiente.' } };
const redirectTo = () => `${window.location.origin}/`;

// ---------- Início ----------
const LEGACY_KEYS = ['painel:usuarios', 'painel:sessao']; // contas e sessão locais da versão anterior (sem servidor)

/**
 * Prepara a sessão antes da primeira tela: apaga o cadastro local antigo, conclui links de e-mail (?code=)
 * e carrega o usuário. Nunca lança erro.
 */
export async function init() {
  try {
    LEGACY_KEYS.forEach((k) => { localStorage.removeItem(k); sessionStorage.removeItem(k); });
  } catch { /* ignora */ }
  // (a limpeza das cópias locais roda depois de carregar a sessão: veja o fim de init)
  if (!supabase) return;

  const params = new URLSearchParams(window.location.search);
  const fromLink = params.has('code') || params.has('error') || params.has('error_code');
  const linkError = params.get('error_description');

  supabase.auth.onAuthStateChange((event, session) => {
    // sem chamadas ao supabase aqui dentro (podem travar); só atualiza o estado
    if (event === 'PASSWORD_RECOVERY') setRecovery(true, session?.user?.id);
    if (event === 'SIGNED_OUT') setRecovery(false);
    setUser(session?.user ?? null);
  });

  try {
    const { data } = await supabase.auth.getSession();
    setUser(data?.session?.user ?? null);
  } catch (e) {
    console.error(e);
  }

  if (fromLink) {
    // tira ?code=... e erros da barra de endereço, mantendo a rota (#...)
    try { window.history.replaceState(null, '', window.location.pathname + window.location.hash); } catch { /* ignora */ }
    if (!user) {
      notice = linkError
        ? 'Link inválido ou vencido. Peça um novo e-mail.'
        : 'Não foi possível concluir pelo link. Abra-o no mesmo navegador em que fez o pedido. Se você já confirmou o e-mail, é só entrar.';
    }
  }

  if (user && readRecovery() === user.id) setRecovery(true, user.id);

  // Sessão guardada mas sem usuário = o servidor não respondeu para renová-la (se ele a recusasse, o supabase-js
  // a apagaria): as cópias locais ficam, e a sessão volta sozinha quando houver conexão.
  if (!user && hasStoredSession()) {
    notice = notice || 'Sem conexão com o servidor. Sua sessão foi mantida: tente recarregar quando a internet voltar.';
    emit(); // a resposta pode demorar mais que a abertura da tela (ver main.jsx): o login já montado precisa saber
  }
  else purgeLocalData(user?.id ?? null); // cópias de contas antigas ou de quem saiu não ficam no aparelho

  // confere em segundo plano se a conta ainda existe no servidor (sem travar a primeira tela nem deslogar offline)
  if (user) {
    supabase.auth.getUser().then(({ error }) => {
      if (error && [401, 403, 404].includes(error.status)) logout();
    }).catch(() => {});
  }
}

// ---------- Cópias locais dos dados da conta ----------
// Favoritos, viagem e foto ficam na conta; este navegador guarda só cópias (painel:<tipo>:<id>), apagadas ao sair.
const LOCAL_COPY_RE = /^painel:[a-z-]+(?::sync)?:[0-9a-fA-F-]{36}$/;

/** Apaga as cópias locais de todas as contas (ou de todas menos a indicada). Também limpa as de contas locais antigas. */
export function purgeLocalData(exceptId = null) {
  try {
    Object.keys(localStorage)
      .filter((k) => LOCAL_COPY_RE.test(k) && !(exceptId && k.endsWith(`:${exceptId}`)))
      .forEach((k) => localStorage.removeItem(k));
  } catch { /* ignora */ }
}

// ---------- Operações ----------
export async function register({ name, email, password, confirm }) {
  const errors = validateRegistration({ name, email, password, confirm });
  if (Object.keys(errors).length) return { ok: false, errors };
  if (!supabase) return noBackend;

  const { data, error } = await supabase.auth.signUp({
    email: normalizeEmail(email),
    password,
    options: { data: { name: String(name).trim() }, emailRedirectTo: redirectTo() },
  });
  if (error) {
    if (error.code === 'weak_password') return { ok: false, errors: { password: 'Senha fraca demais. Use mais caracteres, letras e números.' } };
    if (error.code === 'validate_failed' || error.code === 'email_address_invalid')
      return { ok: false, errors: { email: 'Informe um e-mail válido.' } };
    return { ok: false, errors: { form: formError(error) } };
  }
  // Com confirmação de e-mail ligada, não vem sessão: a conta só vale depois do link enviado por e-mail.
  // (E-mail já cadastrado devolve a mesma resposta, para não revelar quem tem conta.)
  return { ok: true, signedIn: !!data.session };
}

export async function login({ email, password, remember }) {
  const mail = normalizeEmail(email);
  if (!EMAIL_RE.test(mail) || !password)
    return { ok: false, errors: { form: 'Informe e-mail e senha.' } };
  if (!supabase) return noBackend;

  setRemember(remember);
  const restoreSession = detachStoredSession(); // evita herdar o lugar de uma sessão antiga ("manter conectado" diferente)
  const { data, error } = await supabase.auth.signInWithPassword({ email: mail, password });
  if (error) {
    if (isNetwork(error) || isRate(error) || error.status >= 500) restoreSession(); // falha do servidor não desloga
    if (error.code === 'email_not_confirmed')
      return { ok: false, errors: { form: 'Confirme seu e-mail antes de entrar. Procure a mensagem que enviamos (e a caixa de spam).' } };
    if (error.code === 'invalid_credentials' || error.status === 400)
      return { ok: false, errors: { form: 'E-mail ou senha incorretos.' } };
    return { ok: false, errors: { form: formError(error) } };
  }
  setRecovery(false); // entrou com a senha: não há recuperação pendente
  setUser(data.user);
  if (!user) return { ok: false, errors: { form: GENERIC_MSG } };
  return { ok: true, user };
}

/** Pede o e-mail de "esqueci a senha". Responde igual exista a conta ou não. */
export async function requestPasswordReset(email) {
  const mail = normalizeEmail(email);
  if (!EMAIL_RE.test(mail)) return { ok: false, error: 'Informe um e-mail válido.' };
  if (!supabase) return { ok: false, error: noBackend.errors.form };
  const { error } = await supabase.auth.resetPasswordForEmail(mail, { redirectTo: redirectTo() });
  if (error && (isNetwork(error) || isRate(error))) return { ok: false, error: formError(error) };
  return { ok: true };
}

/** Define a nova senha depois do link de recuperação. */
export async function setNewPassword({ password, confirm }) {
  const pw = validatePassword(password);
  if (pw) return { ok: false, field: 'password', error: pw };
  if (password !== confirm) return { ok: false, field: 'confirm', error: 'As senhas não coincidem.' };
  if (!supabase) return { ok: false, error: noBackend.errors.form };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === 'same_password') return { ok: false, field: 'password', error: 'Escolha uma senha diferente da atual.' };
    if (error.code === 'weak_password') return { ok: false, field: 'password', error: 'Senha fraca demais. Use mais caracteres, letras e números.' };
    return { ok: false, error: formError(error) };
  }
  setRecovery(false);
  return { ok: true };
}

/** Encerra a sessão neste aparelho. A navegação para o login fica com o AuthProvider. */
export async function logout() {
  setRecovery(false);
  setUser(null);
  try {
    if (supabase) await supabase.auth.signOut({ scope: 'local' });
  } catch (e) {
    console.error(e);
  }
  clearAuthLeftovers();
  purgeLocalData(); // sai da conta = as cópias dos dados dela saem do aparelho (voltam ao entrar de novo)
}

/** Atualiza o nome (perfil no banco + dados da conta). */
export async function updateName(name) {
  const clean = String(name || '').trim();
  if (clean.length < 2) return { ok: false, error: 'Informe seu nome (mínimo 2 letras).' };
  if (clean.length > 80) return { ok: false, error: 'O nome pode ter no máximo 80 letras.' };
  if (!user || !supabase) return { ok: false, error: 'Sessão expirada. Entre novamente.' };

  const previous = user.name;
  const saved = await supabase.from('profiles').update({ name: clean }).eq('id', user.id);
  if (saved.error) return { ok: false, error: saved.status === 0 ? NET_MSG : 'Não foi possível salvar o nome. Nada foi alterado.' }; // status 0 = sem rede

  const { data, error } = await supabase.auth.updateUser({ data: { name: clean } });
  if (error) {
    await supabase.from('profiles').update({ name: previous }).eq('id', user.id); // desfaz: nada fica pela metade
    return { ok: false, error: isNetwork(error) ? NET_MSG : 'Não foi possível salvar o nome. Nada foi alterado.' };
  }
  setUser(data.user);
  return { ok: true };
}

/** Baixa tudo o que a conta guarda sobre o usuário (direito de acesso, LGPD art. 18). */
export async function exportMyData() {
  if (!user || !supabase) return { ok: false, error: 'Sessão expirada. Entre novamente.' };
  const r = await Cloud.exportAll(user.id);
  if (!r.ok) return { ok: false, error: looksOffline(r.error) ? NET_MSG : 'Não foi possível reunir seus dados agora. Tente novamente.' };
  return { ok: true, data: r.data };
}

/** Exclui a conta e todos os dados dela. Pede a senha de novo para confirmar que é o próprio dono. */
export async function deleteAccount(password) {
  if (!user || !supabase) return { ok: false, error: 'Sessão expirada. Entre novamente.' };
  if (!password) return { ok: false, error: 'Digite sua senha para confirmar.' };
  const check = await supabase.auth.signInWithPassword({ email: user.email, password });
  if (check.error) {
    if (check.error.code === 'invalid_credentials' || check.error.status === 400) return { ok: false, error: 'Senha incorreta.' };
    return { ok: false, error: formError(check.error) };
  }
  const gone = await Cloud.deleteAccount(user.id);
  if (!gone.ok) return { ok: false, error: looksOffline(gone.error) ? NET_MSG : 'Não foi possível excluir a conta agora. Tente de novo em instantes.' };
  notice = 'Sua conta e seus dados foram excluídos.';
  await logout();
  return { ok: true };
}

// ---------- Dados por usuário ----------
// Favoritos, viagem atual e paradas favoritas ainda ficam neste navegador (entrega 3 leva para a conta):
// a chave vira "<base>:<id do usuário>". Sem usuário logado não há o que ler nem gravar.
const userKey = (base) => (user ? `${base}:${user.id}` : null);

export function readUserData(base, fallback) {
  const key = userKey(base);
  if (!key) return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeUserData(base, value) {
  const key = userKey(base);
  if (!key) return false;
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
