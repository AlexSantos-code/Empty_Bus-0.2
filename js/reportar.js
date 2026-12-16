'use strict';

/**
 * Empty-Bus - tela Reportar problema (#reportar)
 *
 * Não há backend: o relato vira um link mailto: com assunto e corpo prontos, que abre o aplicativo
 * de e-mail do usuário já endereçado a REPORT_EMAIL. Se o aplicativo de e-mail não abrir (ou a
 * mensagem for grande demais para um link), "Copiar mensagem" copia o texto para ser colado num e-mail.
 *
 * Quando houver backend, troque o envio (submit) por um fetch() à API.
 */
(() => {
  const REPORT_EMAIL = 'etealexsantos@outook.com';
  const MAX_URL = 1900; // limite prático de links mailto: em vários aplicativos de e-mail
  const MIN_MESSAGE = 10;

  const $ = (sel, root = document) => root.querySelector(sel);
  const form = $('#reportar-form');
  const typeEl = $('#rp-tipo');
  const msgEl = $('#rp-msg');
  const techEl = $('#rp-tech');
  const errEl = $('#rp-err');
  const hintEl = $('#rp-hint');
  const countEl = $('#rp-count');

  document.querySelectorAll('[data-report-email]').forEach((n) => { n.textContent = REPORT_EMAIL; });

  // ---------- Estado ----------
  let lastRoute = '#inicio'; // tela de onde o usuário veio (vai nas informações técnicas)
  let loadedUser = Auth.currentUser()?.id ?? null;

  const updateCount = () => { countEl.textContent = `${msgEl.value.length}/${msgEl.maxLength}`; };
  const hideHint = () => { hintEl.hidden = true; hintEl.textContent = ''; };
  const showHint = (text) => { hintEl.textContent = text; hintEl.hidden = false; };

  window.addEventListener('painel:route', (e) => {
    const { name, query } = e.detail;
    if (name !== 'reportar') {
      lastRoute = `#${name}${query ? `?${query}` : ''}`;
      return;
    }
    // Outra conta na mesma aba: não mostra o rascunho da anterior.
    const id = Auth.currentUser()?.id ?? null;
    if (id !== loadedUser) {
      loadedUser = id;
      form.reset();
      updateCount();
    }
    errEl.textContent = '';
    hideHint();
  });

  // ---------- Montagem da mensagem ----------
  function buildReport() {
    const type = typeEl.options[typeEl.selectedIndex].text;
    const subject = `[Empty-Bus v${APP_VERSION}] ${type}`;
    const lines = [`Tipo: ${type}`, '', msgEl.value.trim()];

    if (techEl.checked) {
      const user = Auth.currentUser();
      lines.push(
        '', '--', 'Informações técnicas',
        `App: Empty-Bus v${APP_VERSION}`,
        `Tela anterior: ${lastRoute}`,
        `Tela do aparelho: ${window.innerWidth}x${window.innerHeight}`,
        `Tema: ${document.documentElement.dataset.tema === 'escuro' ? 'escuro' : 'claro'}`,
        `Navegador: ${navigator.userAgent.slice(0, 140)}`,
        `Data: ${new Date().toLocaleString('pt-BR')}`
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
    if (msgEl.value.trim().length < MIN_MESSAGE) {
      errEl.textContent = `Descreva o problema com pelo menos ${MIN_MESSAGE} caracteres.`;
      msgEl.focus();
      return false;
    }
    errEl.textContent = '';
    return true;
  }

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

  // ---------- Eventos ----------
  msgEl.addEventListener('input', () => {
    updateCount();
    if (errEl.textContent) errEl.textContent = '';
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideHint();
    if (!validate()) return;
    const report = buildReport();

    if (report.url.length > MAX_URL) {
      const ok = await copyText(report.text);
      showHint(ok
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
    showHint(`Abrindo seu aplicativo de e-mail… Se nada abrir, use "Copiar mensagem" e envie para ${REPORT_EMAIL}.`);
  });

  $('#rp-copy').addEventListener('click', async () => {
    hideHint();
    if (!validate()) return;
    const ok = await copyText(buildReport().text);
    showHint(ok
      ? `Mensagem copiada. Cole num e-mail para ${REPORT_EMAIL}.`
      : `Não foi possível copiar automaticamente. Envie sua mensagem para ${REPORT_EMAIL}.`);
  });

  updateCount();
})();
