'use strict';

/**
 * Empty-Bus - versão do app (ÚNICO lugar a alterar a cada versão publicada).
 *
 * Aparece em Configurações > Sobre o app e no assunto/corpo dos relatos enviados por e-mail.
 * Ao publicar uma versão nova: altere APP_VERSION aqui e acrescente a linha no histórico do README.md.
 * Deve ser o primeiro script carregado em index.html.
 */
const APP_VERSION = '0.2.4';

(() => {
  // Textos com {v} no HTML são preenchidos com a versão: data-app-version="Versão {v}" (conteúdo)
  // e data-toast="... {v}" (mensagem que aparece ao tocar).
  document.querySelectorAll('[data-app-version]').forEach((n) => {
    n.textContent = n.dataset.appVersion.replace('{v}', APP_VERSION);
  });
  document.querySelectorAll('[data-toast*="{v}"]').forEach((n) => {
    n.dataset.toast = n.dataset.toast.replace('{v}', APP_VERSION);
  });
})();
