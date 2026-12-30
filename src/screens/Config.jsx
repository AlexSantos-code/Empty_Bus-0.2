import { useRef, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { useAuth } from '../lib/AuthContext.jsx';
import { isoDay } from '../lib/recife.js';
import { applyTheme, LOC_KEY, store, THEME_KEY } from '../lib/store.js';
import { useToast } from '../lib/ToastContext.jsx';
import { APP_VERSION } from '../lib/version.js';
import resumo from '../data/gtfs/resumo.json';
import { feedInfo, staleInfo } from '../lib/schedule.js';

function Row({ icon, title, sub, toast, href, external }) {
  const { showToast } = useToast();
  const inner = (
    <>
      <span className="cf-ic"><Icon id={icon} /></span>
      <span className="cf-tx"><b>{title}</b><small>{sub}</small></span>
      <Icon id="chev" />
    </>
  );
  if (href && external) return <a className="cf-row" href={href} target="_blank" rel="noopener noreferrer">{inner}</a>;
  if (href) return <a className="cf-row" href={href}>{inner}</a>;
  return <button className="cf-row" type="button" onClick={() => showToast(toast)}>{inner}</button>;
}

function Switch({ icon, title, sub, id, checked, onChange }) {
  return (
    <label className="cf-row">
      <span className="cf-ic"><Icon id={icon} /></span>
      <span className="cf-tx"><b>{title}</b><small>{sub}</small></span>
      <input type="checkbox" className="cf-sw" id={id} checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

/** Configurações (#config) */
export default function Config() {
  const { logout, exportMyData, deleteAccount } = useAuth();
  const { showToast } = useToast();
  const [dark, setDark] = useState(() => store.get(THEME_KEY) === 'escuro');
  const [loc, setLoc] = useState(() => store.get(LOC_KEY) !== '0');

  const [busy, setBusy] = useState(null); // 'export' | 'delete' | null
  const [askDelete, setAskDelete] = useState(false);
  const [delError, setDelError] = useState('');
  const delForm = useRef();

  const onExport = async () => {
    setBusy('export');
    try {
      const r = await exportMyData();
      if (!r.ok) { showToast(r.error); return; }
      const blob = new Blob([JSON.stringify(r.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `empty-bus-meus-dados-${isoDay(new Date())}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('Arquivo com os seus dados gerado');
    } catch (e) {
      console.error(e);
      showToast('Não foi possível gerar o arquivo agora.');
    } finally {
      setBusy(null);
    }
  };

  const onDelete = async (e) => {
    e.preventDefault();
    setBusy('delete');
    setDelError('');
    try {
      const r = await deleteAccount(String(new FormData(delForm.current).get('password') || ''));
      if (!r.ok) setDelError(r.error);
    } catch (err) {
      console.error(err);
      setDelError('Ocorreu um erro inesperado. Tente novamente.');
    } finally {
      setBusy(null);
    }
  };

  const onDark = (on) => {
    setDark(on);
    applyTheme(on);
    store.set(THEME_KEY, on ? 'escuro' : 'claro');
  };
  const onLoc = (on) => {
    setLoc(on);
    store.set(LOC_KEY, on ? '1' : '0');
    showToast(on ? 'Localização ativada' : 'Localização desativada');
  };

  return (
    <main id="screen-config" className="app-container cf">
      <header className="cf-hd">
        <a className="cf-hb l" href="#inicio" aria-label="Voltar"><Icon id="back" /></a>
        <h1>Configurações</h1>
      </header>
      <section className="cf-sheet">
        <h2 className="cf-s">Conta</h2>
        <div className="cf-grp">
          <Row icon="user" title="Perfil" sub="Veja e edite suas informações" href="#perfil" />
          <Row icon="bell" title="Notificações" sub="Escolha o que receber" toast="Notificações: em breve" />
        </div>

        <h2 className="cf-s">Privacidade e dados</h2>
        <div className="cf-grp">
          <Row icon="lock" title="Política de Privacidade" sub="Quais dados guardamos e por quê" href="#privacidade" />
          <button className="cf-row" type="button" id="cf-export" disabled={busy === 'export'} onClick={onExport}>
            <span className="cf-ic"><Icon id="info" /></span>
            <span className="cf-tx"><b>Exportar meus dados</b><small>{busy === 'export' ? 'Gerando o arquivo...' : 'Baixe uma cópia (arquivo JSON)'}</small></span>
            <Icon id="chev" />
          </button>
          <button className="cf-row cf-danger" type="button" id="cf-excluir" aria-expanded={askDelete} onClick={() => { setAskDelete((v) => !v); setDelError(''); }}>
            <span className="cf-ic"><Icon id="flag" /></span>
            <span className="cf-tx"><b>Excluir minha conta</b><small>Apaga tudo, sem volta</small></span>
            <Icon id="chev" />
          </button>
        </div>
        {askDelete && (
          <form id="form-excluir" ref={delForm} className="cf-del" noValidate onSubmit={onDelete}>
            <p><b>Esta ação não pode ser desfeita.</b> Serão apagados a conta, o perfil, a foto, as linhas e paradas favoritas e a viagem atual. Para confirmar, digite a sua senha.</p>
            <div className="cf-field"><label htmlFor="del-password">Senha</label><input type="password" id="del-password" name="password" autoComplete="current-password" required /></div>
            <small className="error" id="del-error" role="alert">{delError}</small>
            <div className="cf-actions">
              <button type="submit" className="cf-wide danger" disabled={busy === 'delete'}>{busy === 'delete' ? 'Excluindo...' : 'Excluir definitivamente'}</button>
              <button type="button" className="cf-wide ghost" onClick={() => { setAskDelete(false); setDelError(''); }}>Cancelar</button>
            </div>
          </form>
        )}

        <h2 className="cf-s">Aplicativo</h2>
        <div className="cf-grp">
          <Switch icon="pal" title="Modo escuro" sub="Altere o tema do app" id="cf-dark" checked={dark} onChange={onDark} />
          <Row icon="globe" title="Idioma" sub="Português (BR)" toast="Por enquanto o app está disponível apenas em Português (BR)" />
          <Switch icon="pin" title="Localização" sub="Permita o acesso ao seu local" id="cf-loc" checked={loc} onChange={onLoc} />
        </div>

        <h2 className="cf-s">Suporte</h2>
        <div className="cf-grp">
          <Row icon="help" title="Ajuda" sub="Tire suas dúvidas" toast="Ajuda: em breve" />
          <Row icon="flag" title="Reportar um problema" sub="Envie um erro ou sugestão por e-mail" href="#reportar" />
          <Row icon="chat" title="Fale conosco" sub="Envie sua mensagem" toast="Fale conosco: em breve" />
          <Row icon="info" title="Sobre o app" sub={`Versão ${APP_VERSION}`} toast={`Empty-Bus - versão ${APP_VERSION}`} />
        </div>

        <h2 className="cf-s">Dados e créditos</h2>
        <div className="cf-grp">
          <Row icon="info" title="Linhas, paradas e horários" sub={`${resumo.fonte} · feed ${feedInfo.versao}, gerado em ${feedInfo.geradoEm}, válido até ${feedInfo.validoAte}`} href="https://virtual.granderecife.pe.gov.br/" external />
          <Row icon="info" title="Mapa e endereços" sub="© colaboradores do OpenStreetMap" href="https://www.openstreetmap.org/copyright" external />
        </div>
        {staleInfo(new Date()) && <p className="cf-credit cf-stale" id="cf-stale" role="note">Atenção: os horários podem estar desatualizados ({staleInfo(new Date()).motivo}).</p>}
        <p className="cf-credit" id="cf-credit">A lotação e a espera exibidas são estimativas do protótipo: o feed não tem dados em tempo real.</p>

        <button type="button" className="cf-wide" id="logout-btn" onClick={logout}><Icon id="out" /> Sair da conta</button>
      </section>
    </main>
  );
}
