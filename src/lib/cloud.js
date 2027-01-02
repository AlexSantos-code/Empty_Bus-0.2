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

const isMissingFile = (e) => String(e?.statusCode) === '404' || e?.status === 404 || /object not found/i.test(e?.message || '');

/** A foto da conta como Blob, ou null se não tiver (inclusive se o perfil apontar para um arquivo que já não existe). */
export const downloadPhoto = (userId) => guard(async () => {
  const { data: row, error: rowError } = await supabase.from('profiles').select('photo_path').eq('id', userId).maybeSingle();
  if (rowError) return fail(rowError);
  if (!row?.photo_path) return done(null);
  const { data, error } = await supabase.storage.from('avatars').download(row.photo_path);
  if (error) return isMissingFile(error) ? done(null) : fail(error);
  return done(data);
});

export const uploadPhoto = (userId, blob) => guard(async () => {
  const path = photoPath(userId);
  const up = await supabase.storage.from('avatars').upload(path, blob, { upsert: true, contentType: 'image/jpeg', cacheControl: '0' });
  if (up.error) return fail(up.error);
  const { error } = await supabase.from('profiles').update({ photo_path: path }).eq('id', userId);
  return error ? fail(error) : done();
});

// ---------- LGPD: exportar e excluir ----------
const blobToDataUrl = (blob) => new Promise((resolve) => {
  const reader = new FileReader();
  reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
  reader.onerror = () => resolve(null);
  reader.readAsDataURL(blob);
});

/** Tudo o que a conta guarda sobre o usuário, num objeto pronto para virar um arquivo. */
export const exportAll = (userId) => guard(async () => {
  const [lines, stops, ride, photo, who, prof] = await Promise.all([
    listSet('lines'),
    listSet('stops'),
    getRide(),
    downloadPhoto(userId),
    supabase.auth.getUser(),
    supabase.from('profiles').select('name, created_at').eq('id', userId).maybeSingle(),
  ]);
  const bad = [lines, stops, ride, photo].find((r) => !r.ok) || who.error || prof.error;
  if (bad) return fail(bad.error || bad);
  const u = who.data.user;
  return done({
    gerado_em: new Date().toISOString(),
    conta: { id: userId, email: u?.email ?? null, nome: prof.data?.name ?? null, criada_em: u?.created_at ?? prof.data?.created_at ?? null },
    linhas_favoritas: [...lines.data].sort(),
    paradas_favoritas: [...stops.data].sort(),
    viagem_atual: ride.data ? { linha: ride.data.line, postura: ride.data.posture === 'seated' ? 'sentado(a)' : 'em pé', desde: new Date(ride.data.at).toISOString() } : null,
    foto_de_perfil: photo.data ? await blobToDataUrl(photo.data) : null,
  });
});

/**
 * Exclui a conta: primeiro o arquivo da foto (pela API do Storage, para não deixar arquivo órfão),
 * depois a função delete_my_account do banco, que apaga o usuário e, em cascata, todo o resto.
 * Se a função falhar, a foto é devolvida à conta (ou, se não der, o perfil deixa de apontar para ela).
 */
export const deleteAccount = (userId) => guard(async () => {
  const backup = await downloadPhoto(userId);
  const removed = await supabase.storage.from('avatars').remove([photoPath(userId)]);
  if (removed.error) return fail(removed.error);
  const { error } = await guard(async () => supabase.rpc('delete_my_account'));
  if (!error) return done();
  await restorePhoto(userId, backup.data);
  return fail(error);
});

async function restorePhoto(userId, blob) {
  // a resposta pode ter se perdido com a conta já excluída: só devolve a foto se a conta ainda existir
  const who = await guard(async () => supabase.auth.getUser());
  if (who.error) return;
  if (blob && (await uploadPhoto(userId, blob)).ok) return;
  await guard(async () => supabase.from('profiles').update({ photo_path: null }).eq('id', userId));
}
