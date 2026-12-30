// Aplica o tema salvo antes da primeira pintura (evita piscar o fundo claro).
// Fica num arquivo próprio (e não inline no index.html) para a Content-Security-Policy poder usar script-src 'self'.
try {
  if (localStorage.getItem('painel:tema') === 'escuro') {
    document.documentElement.dataset.tema = 'escuro';
    var cor = document.querySelector('meta[name="theme-color"]'); // cor da barra do navegador
    if (cor) cor.setAttribute('content', '#120c1c');
  }
} catch (e) {}
