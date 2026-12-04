const menuButton = document.querySelector('.menu-toggle');
const appShell = document.querySelector('.app-shell');

if (menuButton && appShell) {
  const narrowScreen = window.matchMedia('(max-width: 52rem)');

  function setMenu(open) {
    appShell.classList.toggle('menu-closed', !open);
    menuButton.setAttribute('aria-expanded', String(open));
  }

  setMenu(!narrowScreen.matches);
  menuButton.hidden = false;
  narrowScreen.addEventListener('change', (event) => setMenu(!event.matches));
  menuButton.addEventListener('click', () => {
    setMenu(menuButton.getAttribute('aria-expanded') !== 'true');
  });
  appShell.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      menuButton.focus();
    }
  });
}

document.querySelectorAll('form[data-confirm]').forEach((form) => {
  form.addEventListener('submit', (event) => {
    if (!window.confirm(form.dataset.confirm)) {
      event.preventDefault();
    }
  });
});

document.querySelectorAll('[data-print]').forEach((button) => {
  button.hidden = false;
  button.addEventListener('click', () => window.print());
});
