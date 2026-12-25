/**
 * Dados da conta no Supabase: linhas favoritas, paradas favoritas, viagem atual e foto de perfil.
 * Toda função devolve { ok: true, data } ou { ok: false, error } e nunca lança erro: quem chama decide o que mostrar.
 * As regras de acesso (RLS) ficam no banco (supabase/migrations); aqui só se fala com a API.
 */
import { supabase } from './supabase.js';

export const CLOUD = !!supabase;
const ID_RE = /^[A-Za-z0-9._-]{1,20}$/;
export const validId = (id) => typeof id === 'string' && ID_RE.test(id);

const fail = (error) => ({ ok: false, error });
const done = (data = null) => ({ ok: true, data });
const guard = async (fn) => {
  if (!supabase) return fail(new Error('sem servidor'));
  try {
    return await fn();
  } catch (e) {
    return fail(e);
  }
};

// ---------- favoritos (linhas e paradas) ----------
const SETS = {
  lines: { table: 'favorites', col: 'line_id' },
  stops: { table: 'favorite_stops', col: 'stop_id' },
};

/** Todos os ids favoritos da conta (as regras do banco já limitam à conta de quem está logado). */
export const listSet = (kind) => guard(async () => {
  const { table, col } = SETS[kind];
  const { data, error } = await supabase.from(table).select(col).limit(1000);
  return error ? fail(error) : done(new Set((data || []).map((r) => String(r[col]))));
});

export const addToSet = (kind, userId, ids) => guard(async () => {
  const { table, col } = SETS[kind];
  const rows = [...ids].filter(validId).map((id) => ({ user_id: userId, [col]: id }));
  if (!rows.length) return done();
  // já existir não é erro (outra aba ou aparelho pode ter favoritado antes)
  const { error } = await supabase.from(table).upsert(rows, { onConflict: `user_id,${col}`, ignoreDuplicates: true });
  return error ? fail(error) : done();
});

export const removeFromSet = (kind, userId, id) => guard(async () => {
  const { table, col } = SETS[kind];
  const { error } = await supabase.from(table).delete().eq('user_id', userId).eq(col, id);
  return error ? fail(error) : done();
});

// ---------- viagem atual ----------
const toRide = (row) => {
  if (!row) return null;
  const at = Date.parse(row.started_at);
  return typeof row.line_id === 'string' && Number.isFinite(at) ? { line: row.line_id, posture: row.posture, at } : null;
};

/** A viagem em andamento (o banco esconde as de mais de 3 h). */
export const getRide = () => guard(async () => {
  const { data, error } = await supabase.from('rides').select('line_id, posture, started_at').maybeSingle();
  return error ? fail(error) : done(toRide(data));
});

export const boardRide = (line, posture) => guard(async () => {
  const { data, error } = await supabase.rpc('board_ride', { p_line: line, p_posture: posture });
  return error ? fail(error) : done(toRide(data));
});

/** Mudou de lugar na mesma linha: troca a postura sem reiniciar as 3 h. */
export const changePosture = (posture) => guard(async () => {
  const { data, error } = await supabase.rpc('change_ride_posture', { p_posture: posture });
  return error ? fail(error) : done(toRide(data));
});

export const leaveRide = (userId) => guard(async () => {
  const { error } = await supabase.from('rides').delete().eq('user_id', userId);
  return error ? fail(error) : done();
});

// ---------- foto de perfil (bucket privado "avatars", um arquivo por usuário) ----------
const photoPath = (userId) => `${userId}/foto.jpg`;

/** A foto da conta como Blob, ou null se não tiver. */
export const downloadPhoto = (userId) => guard(async () => {
  const { data: row, error: rowError } = await supabase.from('profiles').select('photo_path').eq('id', userId).maybeSingle();
  if (rowError) return fail(rowError);
  if (!row?.photo_path) return done(null);
  const { data, error } = await supabase.storage.from('avatars').download(row.photo_path);
  return error ? fail(error) : done(data);
});

export const uploadPhoto = (userId, blob) => guard(async () => {
  const path = photoPath(userId);
  const up = await supabase.storage.from('avatars').upload(path, blob, { upsert: true, contentType: 'image/jpeg', cacheControl: '0' });
  if (up.error) return fail(up.error);
  const { error } = await supabase.from('profiles').update({ photo_path: path }).eq('id', userId);
  return error ? fail(error) : done();
});
