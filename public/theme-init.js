// Aplica o tema antes da primeira pintura (evita piscar o tema errado).
// Arquivo externo porque a CSP de produção não permite script inline.
// Regra igual à de `AppContext`: escuro, salvo preferência salva "false".
(function () {
  try {
    if (localStorage.getItem('luthier_dark_mode') === 'false') return;
  } catch (e) {
    // storage bloqueada: segue no padrão (escuro)
  }
  document.documentElement.classList.add('dark');
})();
