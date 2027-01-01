const nav = document.querySelector('.nav');
const menu = document.querySelector('.menu-toggle');
const languageToggle = document.querySelector('.language-toggle');

if (languageToggle) {
  function syncLanguageLink() {
    languageToggle.search = window.location.search;
    languageToggle.hash = window.location.hash;
  }
  syncLanguageLink();
  window.addEventListener('hashchange', syncLanguageLink);
}

function closeMenu() {
  nav.classList.remove('open');
  menu.setAttribute('aria-expanded', 'false');
}

menu.addEventListener('click', () => {
  menu.setAttribute('aria-expanded', String(nav.classList.toggle('open')));
});
nav.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
window.matchMedia('(min-width: 1101px)').addEventListener('change', closeMenu);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    closeMenu();
    menu.focus();
  }
});

document.getElementById('year').textContent = new Date().getFullYear();

if (document.body.dataset.page === 'index') {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('visible');
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach(node => observer.observe(node));
  const map = document.querySelector('.generated-map');
  if (map && window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
    map.classList.add('routes-ready');
    observer.observe(map);
  }
}

if (document.body.dataset.page === 'contact') {
  window.IntronContactForm.render(document.documentElement.lang);
}
