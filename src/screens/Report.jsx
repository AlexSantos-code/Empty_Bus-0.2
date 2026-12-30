import { useRef, useState } from 'react';
import { dateTimeBR } from '../lib/recife.js';
import Icon from '../components/Icon.jsx';
import { useAuth } from '../lib/AuthContext.jsx';
import { getPreviousHash } from '../lib/router.js';
import { APP_VERSION } from '../lib/version.js';

/**
 * Reportar problema (#reportar)
 *
 * Não há backend: o relato vira um link mailto: com assunto e corpo prontos, que abre o aplicativo
 * de e-mail do usuário já endereçado a REPORT_EMAIL. Se o aplicativo de e-mail não abrir (ou a
 * mensagem for grande demais para um link), "Copiar mensagem" copia o texto para ser colado num e-mail.
 *
 * Quando houver backend, troque o envio (submit) por um fetch() à API.
 */
const REPORT_EMAIL = 'etealexsantos@outlook.com';
const MAX_URL = 1900; // limite prático de links mailto: em vários aplicativos de e-mail
const MIN_MESSAGE = 10;
const MAX_LENGTH = 1000;
const TYPES = [
  ['bug', 'Erro no aplicativo'],
  ['dados', 'Lotação, horário ou linha incorretos'],
  ['sugestao', 'Sugestão'],
  ['outro', 'Outro assunto'],
];

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch { /* tenta o método antigo */ }
  try {
    const t = document.createElement('textarea');
    t.value = text;
    t.style.cssText = 'position:fixed;opacity:0;';
    document.body.appendChild(t);
    t.select();
    const ok = document.execCommand('copy');
    t.remove();
    return ok;
  } catch {
    return false;
  }
}

export default function Report() {
  const { user } = useAuth();
  const [type, setType] = useState('bug');
  const [msg, setMsg] = useState('');
  const [tech, setTech] = useState(true);
  const [err, setErr] = useState('');
  const [hint, setHint] = useState('');
  const msgRef = useRef();
  // tela de onde o usuário veio (vai nas informações técnicas)
  const [lastRoute] = useState(() => getPreviousHash() || '#inicio');

  function buildReport() {
    const typeLabel = TYPES.find(([k]) => k === type)[1];
    const subject = `[Empty-Bus v${APP_VERSION}] ${typeLabel}`;
    const lines = [`Tipo: ${typeLabel}`, '', msg.trim()];

    if (tech) {
      lines.push(
        '', '--', 'Informações técnicas',
        `App: Empty-Bus v${APP_VERSION}`,
        `Tela anterior: ${lastRoute}`,
        `Tela do aparelho: ${window.innerWidth}x${window.innerHeight}`,
        `Tema: ${document.documentElement.dataset.tema === 'escuro' ? 'escuro' : 'claro'}`,
        `Navegador: ${navigator.userAgent.slice(0, 140)}`,
        `Data: ${dateTimeBR(new Date())} (horário do Recife)`
      );
      if (user) lines.push(`Conta: ${user.name} <${user.email}>`);
    }

    const body = lines.join('\r\n');
    return {
      url: `mailto:${REPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
      text: `Para: ${REPORT_EMAIL}\nAssunto: ${subject}\n\n${body.replace(/\r\n/g, '\n')}`,
    };
  }

  function validate() {
    if (msg.trim().length < MIN_MESSAGE) {
      setErr(`Descreva o problema com pelo menos ${MIN_MESSAGE} caracteres.`);
      msgRef.current?.focus();
      return false;
    }
    setErr('');
    return true;
  }

  async function onSubmit(e) {
    e.preventDefault();
    setHint('');
    if (!validate()) return;
    const report = buildReport();

    if (report.url.length > MAX_URL) {
      const ok = await copyText(report.text);
      setHint(ok
        ? `A mensagem é grande demais para abrir direto no aplicativo de e-mail. Ela foi copiada: cole num novo e-mail para ${REPORT_EMAIL}.`
        : `A mensagem é grande demais para abrir direto no aplicativo de e-mail. Use "Copiar mensagem" e envie para ${REPORT_EMAIL}.`);
      return;
    }

    // O link precisa estar no documento para o clique funcionar em todos os navegadores.
    const a = document.createElement('a');
    a.href = report.url;
    a.hidden = true;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setHint(`Abrindo seu aplicativo de e-mail… Se nada abrir, use "Copiar mensagem" e envie para ${REPORT_EMAIL}.`);
  }

  async function onCopy() {
    setHint('');
    if (!validate()) return;
    const ok = await copyText(buildReport().text);
    setHint(ok
      ? `Mensagem copiada. Cole num e-mail para ${REPORT_EMAIL}.`
      : `Não foi possível copiar automaticamente. Envie sua mensagem para ${REPORT_EMAIL}.`);
  }

  return (
    <main id="screen-reportar" className="app-container cf">
      <header className="cf-hd">
        <a className="cf-hb l" href="#config" aria-label="Voltar"><Icon id="back" /></a>
        <h1>Reportar problema</h1>
      </header>
      <section className="cf-sheet">
        <form id="reportar-form" className="cf-form" noValidate onSubmit={onSubmit}>
          <p className="cf-help">Descreva o que aconteceu. Ao enviar, abrimos seu aplicativo de e-mail com a mensagem pronta para <strong data-report-email>{REPORT_EMAIL}</strong>.</p>
          <div className="cf-field">
            <label htmlFor="rp-tipo">Tipo</label>
            <select id="rp-tipo" value={type} onChange={(e) => setType(e.target.value)}>
              {TYPES.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </div>
          <div className="cf-field">
            <label htmlFor="rp-msg">Mensagem</label>
            <textarea
              id="rp-msg" ref={msgRef} rows={6} maxLength={MAX_LENGTH} value={msg}
              placeholder="O que aconteceu? Em qual tela? O que você esperava ver?"
              onChange={(e) => { setMsg(e.target.value); if (err) setErr(''); }}
            />
            <small className="cf-count" id="rp-count" aria-hidden="true">{msg.length}/{MAX_LENGTH}</small>
          </div>
          <label className="cf-check"><input type="checkbox" id="rp-tech" checked={tech} onChange={(e) => setTech(e.target.checked)} /> Incluir informações técnicas (versão do app, tela anterior, navegador, nome e e-mail da conta)</label>
          <small className="cf-err" id="rp-err" role="alert">{err}</small>
          <p className="cf-help" id="rp-hint" role="status" hidden={!hint}>{hint}</p>
          <div className="cf-actions">
            <button type="button" className="cf-wide ghost" id="rp-copy" onClick={onCopy}>Copiar mensagem</button>
            <button type="submit" className="cf-wide solid">Enviar por e-mail</button>
          </div>
        </form>
      </section>
    </main>
  );
}
