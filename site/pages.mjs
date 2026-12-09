const pageNames = { about: 'navAbout', materials: 'navSolutions', contact: 'navContact' };

function brand(copy, home, base, footer = false) {
  const logo = footer ? 'intron-logo-white.png' : 'intron-logo-vertical-black.jpeg';
  return `<a class="brand${footer ? ' footer-brand' : ''}" href="${home ? '#top' : 'index.html'}" aria-label="${copy.homeLabel}">
    <img class="brand-logo brand-logo-${footer ? 'light' : 'dark'}" src="${base}assets/${logo}" alt="${copy.logoAlt}">
    <span class="brand-wordmark"><b>INTRON</b><small>GLOBAL</small></span>
  </a>`;
}

function header(copy, page, lang, base) {
  const home = page === 'index';
  const other = lang === 'en' ? 'ko' : 'en';
  const homeUrl = base === './' ? 'en/index.html' : 'index.html';
  const navLink = name => `<a href="${name}.html"${page === name ? ' aria-current="page"' : ''}>${copy[pageNames[name]]}</a>`;
  return `<header class="header${home ? '' : ' sub-header'}"${home ? ' id="top"' : ''}>
    ${brand(copy, home, base)}
    <nav class="nav" aria-label="${copy.navLabel}">
      ${navLink('about')} ${navLink('materials')}
      <a href="${home ? '' : homeUrl}#network">${copy.navNetwork}</a> ${navLink('contact')}
    </nav>
    <div class="header-actions">
      <button class="language-toggle" type="button" data-target="${base}${other}/${home ? '' : page + '.html'}" aria-label="${copy.languageLabel}"><span${lang === 'en' ? ' class="active"' : ''}>EN</span><span>/</span><span${lang === 'ko' ? ' class="active"' : ''}>KR</span></button>
      <button class="menu-toggle" type="button" aria-label="${copy.menuLabel}" aria-expanded="false"><span></span><span></span></button>
    </div>
  </header>`;
}

function footer(copy, page, base, legacy) {
  const home = page === 'index';
  const cta = home || page === 'about' ? `<div class="footer-top">
    <div><p class="eyebrow light">${copy.footerEyebrow}</p><h2>${copy.footerTitle}</h2></div>
    <a class="button button-primary" href="contact.html">${copy.footerButton}</a></div>` : '';
  return `<footer class="footer footer-rich" id="footer-contact">${cta}
    <div class="footer-bottom">${brand(copy, home, base, true)}
      <div class="footer-company"><strong>INTRON GLOBAL CO., LTD.</strong><br>${copy.footerBusiness}<br>${copy.footerAddress}
        <small class="footer-copyright">© <span id="year"></span> INTRON GLOBAL CO., LTD.</small>
      </div>
      ${legacy ? '<div class="footer-contact"><a href="mailto:intron1101@gmail.com">intron1101@gmail.com</a><br>FAX. 0504-423-5748</div>' : ''}
      <a href="#top" class="to-top">${copy.toTop}</a>
    </div>
  </footer>`;
}

function about(copy) {
  const d = copy.about;
  const facts = d.facts.map(([title, detail], i) =>
    `<article><span>0${i + 1}</span><h3>${title}</h3><p>${detail}</p></article>`).join('\n');
  return `<section class="sub-content about-page"><p class="about-page-lead">${d.lead}</p>
    <div class="fact-grid">${facts}</div>
    <div class="about-statement"><p class="eyebrow">INTRON GLOBAL</p><h2>${d.sectionTitle}</h2><p>${d.copy}</p>
    <a class="button button-primary" href="materials.html">${copy.navSolutions} <span>↗</span></a></div></section>`;
}

function materials(copy) {
  const d = copy.materials;
  const cards = d.groups.map(([number, title, description, items]) => `<article class="portfolio-card">
    <span>${number}</span><p class="eyebrow">${title}</p><h2>${description}</h2>
    <ul>${items.map(item => `<li>${item}</li>`).join('')}</ul></article>`).join('\n');
  return `<section class="sub-content portfolio-grid">${cards}</section>
    <section class="sub-closing"><p class="eyebrow">INTRON GLOBAL</p><h2>${d.afterTitle}</h2><p>${d.after}</p>
    <a class="button button-primary" href="contact.html">${copy.footerButton}</a></section>`;
}

function contact(copy) {
  const d = copy.contact;
  const cards = d.cards.map(([label, value], i) => `<article><span>${label}</span>
    ${i === 0 ? `<a href="mailto:${value}">${value}</a>` : `<p>${value}</p>`}</article>`).join('\n');
  return `<section class="sub-content contact-page"><p class="contact-helper">${d.helper}</p>
    <div class="contact-page-cards">${cards}</div><a class="button button-primary" href="mailto:${d.cards[0][1]}">${d.button}</a></section>`;
}

const subpages = { about, materials, contact };

export function renderPage({ page, lang, copy, homeTemplate, legacy = false }) {
  const home = page === 'index';
  const base = legacy ? './' : '../';
  const styles = ['style', ...(!home ? ['subpage'] : []), ...(page === 'contact' ? ['contact-form'] : []), 'design'];
  const number = ['about', 'materials', 'contact'].indexOf(page) + 1;
  const content = home ? homeTemplate.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (key === 'base') return base;
    if (typeof copy[key] !== 'string') throw new Error(`Missing ${lang} home text: ${key}`);
    return copy[key];
  }) : `<section class="sub-hero"><div><p class="eyebrow light">${copy[page].label}</p>
    <h1>${copy[page].title}</h1><p>${copy[page].intro}</p></div>
    ${legacy ? `<span class="sub-page-index">0${number}</span>` : ''}</section>
    ${subpages[page](copy)}`;
  return `<!doctype html>
<html lang="${lang}"${legacy ? '' : ' class="localized"'}>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <meta name="description" content="${home ? copy.aboutLead : copy[page].description ?? copy[page].intro}">
  ${page === 'contact' ? '<meta name="contact-api-endpoint" content="https://intronglobal.dlwnsdn0825.workers.dev/api/contact">\n  <meta name="turnstile-site-key" content="0x4AAAAAAFjywf3QmdMdLC9p">' : ''}
  <title>${home ? copy.homeTitle : copy[pageNames[page]] + ' | INTRON GLOBAL'}</title>
  <link rel="icon" type="image/png" href="${base}assets/favicon.png">
  ${styles.map(name => `<link rel="stylesheet" href="${base}${name}.css">`).join('\n  ')}
</head>
<body data-page="${page}"><div class="site-shell${home ? '' : ' sub-shell'}"${home ? '' : ' id="top"'}>
  ${header(copy, page, lang, base)}
  <main>${content}</main>
  ${footer(copy, page, base, legacy)}
</div>
${page === 'contact' ? `<script src="${base}contact-api.js"></script>` : ''}
<script src="${base}app.js"></script>
</body>
</html>\n`;
}
