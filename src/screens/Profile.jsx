import { PHOTO_TYPES, photoProblem } from '../lib/photo.js';
import { useEffect, useRef, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { useAuth } from '../lib/AuthContext.jsx';
import * as Cloud from '../lib/cloud.js';
import { getPreviousName } from '../lib/router.js';
import { readProfile, writeProfile } from '../lib/profile.js';
import { useToast } from '../lib/ToastContext.jsx';

function InfoRow({ icon, title, value, onClick, id }) {
  return (
    <button className="cf-row" type="button" onClick={onClick}>
      <span className="cf-ic"><Icon id={icon} /></span>
      <span className="cf-tx"><b>{title}</b><small id={id}>{value}</small></span>
      <Icon id="chev" />
    </button>
  );
}

/** Perfil (#perfil) */
export default function Profile() {
  const { user, updateName } = useAuth();
  const { showToast } = useToast();
  const [profile, setProfile] = useState(() => readProfile(user));
  const [editing, setEditing] = useState(false);
  const [focusId, setFocusId] = useState('pf-name');
  const [form, setForm] = useState({ name: '' });
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);
  const fileRef = useRef();
  const backHref = getPreviousName() === 'config' ? '#config' : '#inicio';

  // A foto da conta (se tiver) vale mais do que a cópia deste navegador; sem rede, fica a cópia.
  useEffect(() => {
    if (!Cloud.CLOUD) return undefined;
    let alive = true;
    Cloud.downloadPhoto(user.id).then((r) => {
      if (!alive || !r.ok || !r.data) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (!alive || typeof reader.result !== 'string') return;
        const p = { ...readProfile(user), photo: reader.result };
        writeProfile(user, p);
        setProfile(p);
      };
      reader.readAsDataURL(r.data);
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id]);

  // foca o campo escolhido ao abrir o formulário
  useEffect(() => {
    if (editing) document.getElementById(focusId)?.focus();
  }, [editing, focusId]);

  const startEdit = (field = 'name') => {
    setForm({ name: user.name });
    setErr('');
    setFocusId(`pf-${field}`);
    setEditing(true);
  };
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const fail = (msg, id) => {
    setErr(msg);
    if (id) document.getElementById(id)?.focus();
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const name = form.name.trim();
    if (name.length < 2) return fail('Informe seu nome (mínimo 2 letras).', 'pf-name');

    setSaving(true);
    try {
      const saved = await updateName(name);
      if (!saved.ok) return fail(saved.error, 'pf-name');
      setEditing(false);
      setErr('');
      showToast('Perfil atualizado');
    } catch (error) {
      console.error(error);
      fail('Ocorreu um erro inesperado. Tente novamente.');
    } finally {
      setSaving(false);
    }
  };

  // Foto reduzida para 256x256 e guardada no navegador
  const onFile = (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const problem = photoProblem(file);
    if (problem) { showToast(problem); return; }

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const SIZE = 256;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = SIZE;
      const side = Math.min(img.width, img.height);
      if (!side) { showToast('Não foi possível ler a imagem.'); return; }
      canvas.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, SIZE, SIZE);

      const photo = canvas.toDataURL('image/jpeg', 0.85);
      canvas.toBlob(async (blob) => {
        if (!blob) { showToast('Não foi possível salvar a foto.'); return; }
        if (Cloud.CLOUD) {
          const sent = await Cloud.uploadPhoto(user.id, blob);
          if (!sent.ok) { showToast('Não foi possível salvar a foto. Verifique a conexão.'); return; }
        }
        const p = { ...readProfile(user), photo };
        if (writeProfile(user, p)) { setProfile(p); showToast('Foto atualizada'); }
        else showToast('Foto salva na conta, mas não neste navegador.');
      }, 'image/jpeg', 0.85);
    };
    img.onerror = () => { URL.revokeObjectURL(url); showToast('Não foi possível ler a imagem.'); };
    img.src = url;
  };

  return (
    <main id="screen-perfil" className="app-container cf">
      <header className="cf-hd">
        <a className="cf-hb l" id="perfil-back" href={backHref} aria-label="Voltar"><Icon id="back" /></a>
        <h1>Perfil</h1>
        <button type="button" className="cf-hb r" id="perfil-bell" aria-label="Notificações" onClick={() => showToast('Você não tem novas notificações')}><Icon id="bell" /></button>
      </header>
      <section className="cf-sheet">
        <div className="cf-who">
          <div className="cf-av">
            <svg id="perfil-icon" aria-hidden="true" hidden={!!profile.photo}><use href="#ic-user" /></svg>
            <img id="perfil-img" alt="Foto do perfil" src={profile.photo || undefined} hidden={!profile.photo} />
            <button type="button" className="cf-cam" id="perfil-foto" aria-label="Alterar foto" onClick={() => fileRef.current.click()}><Icon id="cam" /></button>
            <input type="file" id="perfil-file" accept={PHOTO_TYPES.join(',')} hidden ref={fileRef} onChange={onFile} />
          </div>
          <div>
            <p id="perfil-nome">{user.name}</p>
            <p id="perfil-email">{user.email}</p>
          </div>
        </div>

        <div id="perfil-view" hidden={editing}>
          <h2 className="cf-s">Minhas informações</h2>
          <div className="cf-grp">
            <InfoRow icon="user" title="Nome" id="pv-name" value={user.name} onClick={() => startEdit('name')} />
            <InfoRow icon="mail" title="E-mail" id="pv-email" value={user.email} onClick={() => showToast('O e-mail da conta não pode ser alterado por aqui')} />
          </div>

          <h2 className="cf-s">Preferências</h2>
          <div className="cf-grp">
            <a className="cf-row" id="pv-fav-linhas" href="#linhas?filtro=fav"><span className="cf-ic"><Icon id="star" /></span><span className="cf-tx"><b>Linhas favoritas</b><small>Gerencie suas linhas preferidas</small></span><Icon id="chev" /></a>
            <a className="cf-row" id="pv-fav-paradas" href="#mapa?painel=favoritas"><span className="cf-ic"><Icon id="pin" /></span><span className="cf-tx"><b>Paradas favoritas</b><small>As paradas que você favoritou no mapa</small></span><Icon id="chev" /></a>
          </div>

          <button type="button" className="cf-wide" id="perfil-edit" onClick={() => startEdit('name')}><Icon id="edit" /> Editar perfil</button>
        </div>

        <form id="perfil-form" className="cf-form" noValidate hidden={!editing} onSubmit={onSubmit}>
          <h2 className="cf-s">Editar perfil</h2>
          <div className="cf-field"><label htmlFor="pf-name">Nome</label><input id="pf-name" type="text" autoComplete="name" maxLength={80} value={form.name} onChange={set('name')} /></div>
          <div className="cf-field"><label htmlFor="pf-email">E-mail</label><input id="pf-email" type="email" disabled value={user.email} readOnly /></div>
          <small className="cf-err" id="pf-err" role="alert">{err}</small>
          <div className="cf-actions">
            <button type="button" className="cf-wide ghost" id="pf-cancel" onClick={() => { setEditing(false); setErr(''); }}>Cancelar</button>
            <button type="submit" className="cf-wide solid" disabled={saving}>{saving ? 'Salvando...' : 'Salvar'}</button>
          </div>
        </form>
      </section>
    </main>
  );
}
