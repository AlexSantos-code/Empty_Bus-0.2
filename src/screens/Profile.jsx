import { useEffect, useRef, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { useAuth } from '../lib/AuthContext.jsx';
import { getPreviousName } from '../lib/router.js';
import { store } from '../lib/store.js';
import { useToast } from '../lib/ToastContext.jsx';

const profileKey = (u) => `painel:perfil:${u.id}`;
const readProfile = (u) => {
  try { return JSON.parse(localStorage.getItem(profileKey(u))) || {}; } catch { return {}; }
};
const writeProfile = (u, p) => store.set(profileKey(u), JSON.stringify(p));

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
  const [form, setForm] = useState({ name: '', phone: '', address: '' });
  const [err, setErr] = useState('');
  const fileRef = useRef();
  const backHref = getPreviousName() === 'config' ? '#config' : '#inicio';

  // foca o campo escolhido ao abrir o formulário
  useEffect(() => {
    if (editing) document.getElementById(focusId)?.focus();
  }, [editing, focusId]);

  const startEdit = (field = 'name') => {
    setForm({ name: user.name, phone: profile.phone || '', address: profile.address || '' });
    setErr('');
    setFocusId(`pf-${field}`);
    setEditing(true);
  };
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const fail = (msg, id) => {
    setErr(msg);
    if (id) document.getElementById(id)?.focus();
  };

  const onSubmit = (e) => {
    e.preventDefault();
    const name = form.name.trim();
    const phone = form.phone.trim();
    const address = form.address.trim();
    const digits = phone.replace(/\D/g, '');

    if (name.length < 2) return fail('Informe seu nome (mínimo 2 letras).', 'pf-name');
    if (phone && (digits.length < 10 || digits.length > 11)) return fail('Telefone inválido. Use DDD + número.', 'pf-phone');

    // (mesma ordem da v0.2: o item 1.6 do error.md, "salvar não é atômico", continua pendente)
    const result = updateName(name);
    if (!result.ok) return fail(result.error, 'pf-name');
    const next = { ...readProfile(user), phone, address };
    if (!writeProfile(user, next)) return fail('Não foi possível salvar neste navegador.');

    setProfile(next);
    setEditing(false);
    setErr('');
    showToast('Perfil atualizado');
  };

  // Foto reduzida para 256x256 e guardada no navegador
  const onFile = (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const SIZE = 256;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = SIZE;
      const side = Math.min(img.width, img.height);
      canvas.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, SIZE, SIZE);

      const p = { ...readProfile(user), photo: canvas.toDataURL('image/jpeg', 0.85) };
      if (writeProfile(user, p)) { setProfile(p); showToast('Foto atualizada'); }
      else showToast('Não foi possível salvar a foto.');
    };
    img.onerror = () => { URL.revokeObjectURL(url); showToast('Não foi possível ler a imagem.'); };
    img.src = url;
  };

  return (
    <main id="screen-perfil" className="app-container cf">
      <header className="cf-hd">
        <a className="cf-hb l" id="perfil-back" href={backHref} aria-label="Voltar"><Icon id="back" /></a>
        <h2>Perfil</h2>
        <button type="button" className="cf-hb r" id="perfil-bell" aria-label="Notificações" onClick={() => showToast('Você não tem novas notificações')}><Icon id="bell" /></button>
      </header>
      <section className="cf-sheet">
        <div className="cf-who">
          <div className="cf-av">
            <svg id="perfil-icon" aria-hidden="true" hidden={!!profile.photo}><use href="#user" /></svg>
            <img id="perfil-img" alt="Foto do perfil" src={profile.photo || undefined} hidden={!profile.photo} />
            <button type="button" className="cf-cam" id="perfil-foto" aria-label="Alterar foto" onClick={() => fileRef.current.click()}><Icon id="cam" /></button>
            <input type="file" id="perfil-file" accept="image/*" hidden ref={fileRef} onChange={onFile} />
          </div>
          <div>
            <h4 id="perfil-nome">{user.name}</h4>
            <p id="perfil-email">{user.email}</p>
          </div>
        </div>

        <div id="perfil-view" hidden={editing}>
          <h3 className="cf-s">Minhas informações</h3>
          <div className="cf-grp">
            <InfoRow icon="user" title="Nome" id="pv-name" value={user.name} onClick={() => startEdit('name')} />
            <InfoRow icon="mail" title="E-mail" id="pv-email" value={user.email} onClick={() => showToast('O e-mail da conta não pode ser alterado por aqui')} />
            <InfoRow icon="phone" title="Telefone" id="pv-phone" value={profile.phone || 'Adicionar telefone'} onClick={() => startEdit('phone')} />
          </div>

          <h3 className="cf-s">Preferências</h3>
          <div className="cf-grp">
            <a className="cf-row" href="#linhas?filtro=fav"><span className="cf-ic"><Icon id="star" /></span><span className="cf-tx"><b>Linhas favoritas</b><small>Gerencie suas linhas preferidas</small></span><Icon id="chev" /></a>
            <InfoRow icon="pin" title="Endereço padrão" id="pv-address" value={profile.address || 'Defina um endereço padrão'} onClick={() => startEdit('address')} />
          </div>

          <button type="button" className="cf-wide" id="perfil-edit" onClick={() => startEdit('name')}><Icon id="edit" /> Editar perfil</button>
        </div>

        <form id="perfil-form" className="cf-form" noValidate hidden={!editing} onSubmit={onSubmit}>
          <h3 className="cf-s">Editar perfil</h3>
          <div className="cf-field"><label htmlFor="pf-name">Nome</label><input id="pf-name" type="text" autoComplete="name" maxLength={60} value={form.name} onChange={set('name')} /></div>
          <div className="cf-field"><label htmlFor="pf-email">E-mail</label><input id="pf-email" type="email" disabled value={user.email} readOnly /></div>
          <div className="cf-field"><label htmlFor="pf-phone">Telefone</label><input id="pf-phone" type="tel" autoComplete="tel" inputMode="tel" placeholder="(81) 91234-5678" maxLength={20} value={form.phone} onChange={set('phone')} /></div>
          <div className="cf-field"><label htmlFor="pf-address">Endereço padrão</label><input id="pf-address" type="text" autoComplete="street-address" placeholder="Rua, número, bairro" maxLength={120} value={form.address} onChange={set('address')} /></div>
          <small className="cf-err" id="pf-err" role="alert">{err}</small>
          <div className="cf-actions">
            <button type="button" className="cf-wide ghost" id="pf-cancel" onClick={() => { setEditing(false); setErr(''); }}>Cancelar</button>
            <button type="submit" className="cf-wide solid">Salvar</button>
          </div>
        </form>
      </section>
    </main>
  );
}
