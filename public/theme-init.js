// Aplica o tema antes da primeira pintura (evita piscar o tema errado).
// Arquivo externo porque a CSP de produção não permite script inline.
// Regra igual à de `AppContext`: preferência salva ("true"/"false") ou a do sistema.
(function () {
  var saved = null;
  try {
    saved = localStorage.getItem('luthier_dark_mode');
  } catch (e) {
    // storage bloqueada: segue a preferência do sistema
  }
  var dark =
    saved === 'true' ||
    (saved !== 'false' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  if (dark) document.documentElement.classList.add('dark');
})();
