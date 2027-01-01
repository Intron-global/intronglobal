import { glass, carbon, fibers, fiberDetails } from './fibers.mjs';
import { origin, searchHead } from './search.mjs';

const pageNames = { about: 'navAbout', materials: 'navSolutions', contact: 'navContact' };
const alternateLanguage = { en: 'de', de: 'en', 'en-kr': 'ko', ko: 'en-kr' };
const languageNames = { en: 'English', 'en-kr': 'English', ko: '한국어', de: 'Deutsch' };

function brand(copy, home, base, footer = false) {
  const logo = footer ? 'intron-logo-white.png' : 'intron-logo-vertical-black.jpeg';
  return `<a class="brand${footer ? ' footer-brand' : ''}" href="${home ? '#top' : 'index.html'}" aria-label="${copy.homeLabel}">
    <img class="brand-logo brand-logo-${footer ? 'light' : 'dark'}" src="${base}assets/${logo}" alt="${copy.logoAlt}">
    <span class="brand-wordmark"><b>INTRON</b><small>GLOBAL</small></span>
  </a>`;
}

function header(copy, page, locale, base) {
  const home = page === 'index';
  const other = alternateLanguage[locale];
  const labels = locale === 'ko' || locale === 'en-kr' ? ['ko', 'en-kr'] : ['en', 'de'];
  const toggle = labels.map(code =>
    `<span${locale === code ? ' class="active"' : ''}>${code === 'ko' ? 'KR' : code.slice(0, 2).toUpperCase()}</span>`
  ).join('<span>/</span>');
  const homeUrl = base === './' ? 'en/index.html' : 'index.html';
  const navLink = name => `<a href="${name}.html"${page === name ? ' aria-current="page"' : ''}>${copy[pageNames[name]]}</a>`;
  return `<header class="header${home ? '' : ' sub-header'}"${home ? ' id="top"' : ''}>
    ${brand(copy, home, base)}
    <nav class="nav" aria-label="${copy.navLabel}">
      ${navLink('about')} ${navLink('materials')}
      <a href="${home ? '' : homeUrl}#network">${copy.navNetwork}</a> ${navLink('contact')}
    </nav>
    <div class="header-actions">
      <a class="language-toggle" href="${base}${other}/${home ? '' : page + '.html'}" hreflang="${other}" aria-label="${copy.languageLabel} (${languageNames[other]})">${toggle}</a>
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
      <div class="footer-company" itemscope itemtype="https://schema.org/Organization">
        <link itemprop="url" href="${origin}/">
        <link itemprop="logo" href="${origin}/assets/intron-logo-vertical-black.jpeg">
        <strong itemprop="name">INTRON GLOBAL CO., LTD.</strong><br>${copy.footerBusiness}<br><span itemprop="address">${copy.footerAddress}</span>
        <small class="footer-copyright">© <span id="year"></span> INTRON GLOBAL CO., LTD.</small>
      </div>
      ${legacy ? '<div class="footer-contact"><a href="mailto:intronglobal.info@gmail.com">intronglobal.info@gmail.com</a><br>FAX. 0504-423-5748</div>' : ''}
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

export const categoryImages = {
  fibers: 'glass-carbon-fibers-resins.webp',
  resins: 'engineering-resins.webp',
  additives: 'additives-modifiers.webp',
  equipment: 'water-treatment-cassette.webp'
};

function categoryPhoto(category, copy, base) {
  const file = categoryImages[category];
  const alt = copy.photoAlt[category];
  if (!file || !alt) throw new Error(`Missing product photo or description: ${category}`);
  return `<img class="category-photo photo-${category}" src="${base}assets/${file}" alt="${alt}" loading="lazy" decoding="async">`;
}

function fiberLink(slug, item, prefix = '') {
  const [name, source] = item.split(' <span');
  return `<a class="fiber-link" href="${prefix}${slug}.html">${name}</a>${source ? ' <span' + source : ''}`;
}

function materials(copy, base) {
  const d = copy.materials;
  const cards = d.groups.map(([category, title, description, items], i) => `<article class="portfolio-card" id="${category}">
    ${categoryPhoto(category, copy, base)}
    <div class="portfolio-copy">
      <span>0${i + 1}</span><p class="eyebrow">${title}</p><h2>${description}</h2>
      <ul>${items.map((item, index) => {
        const slug = category === 'fibers' && [glass, carbon][index];
        return `<li>${slug ? fiberLink(slug, item, base === './' ? 'en/' : '') : item}</li>`;
      }).join('')}</ul>
    </div></article>`).join('\n');
  return `<section class="sub-content portfolio-grid">${cards}</section>
    <section class="sub-closing"><p class="eyebrow">INTRON GLOBAL</p><h2>${d.afterTitle}</h2><p>${d.after}</p>
    <a class="button button-primary" href="contact.html">${copy.footerButton}</a></section>`;
}

function contact(copy, base, locale) {
  const d = copy.contact;
  const cards = d.cards.map(([label, value], i) => `<article><span>${label}</span>
    ${i === 0 ? `<a href="mailto:${value}">${value}</a>` : `<p>${value}</p>`}</article>`).join('\n');
  return `<section class="sub-content contact-page" data-privacy-href="${base}${locale}/privacy.html"><p class="contact-helper">${d.helper}</p>
    <div class="contact-page-cards">${cards}</div><a class="button button-primary" href="mailto:${d.cards[0][1]}">${d.button}</a></section>`;
}

const subpages = { about, materials, contact };

export function renderInquiryPrivacy(lang, copy, locale = lang) {
  const notice = copy.inquiryPrivacy;
  const email = copy.contact.cards[0][1];
  const otherLang = alternateLanguage[locale];
  const sections = notice.sections.map(section => {
    const items = section.items?.map(([term, detail]) => `<dt>${term}</dt><dd>${detail}</dd>`).join('\n');
    const providers = section.id === 'providers' ? `<p>${section.linkLabel}</p>
      <ul class="provider-links">
        <li><a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub Pages</a></li>
        <li><a href="https://www.cloudflare.com/privacypolicy/">Cloudflare</a></li>
        <li><a href="https://www.cloudflare.com/turnstile-privacy-policy/">Cloudflare Turnstile</a></li>
        <li><a href="https://policies.google.com/privacy?hl=${lang}">Google Gmail</a></li>
      </ul>` : '';
    return `<section aria-labelledby="${section.id}">
      <h2 id="${section.id}">${section.title}</h2>
      ${section.paragraphs.map(text => `<p>${text}</p>`).join('\n')}
      ${items ? `<dl>${items}</dl>` : ''}
      ${providers}
      ${section.id === 'requests' ? `<p class="note">${notice.contactLabel}<br><a href="mailto:${email}">${email}</a></p>` : ''}
    </section>`;
  });
  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  ${searchHead('privacy', lang, copy, locale)}
  <link rel="icon" href="../assets/favicon.png">
  <link rel="stylesheet" href="../mail-service.css">
</head>
<body><script defer src="../intro.js"></script><main class="inquiry-privacy">
  <nav><a href="contact.html">← ${copy.navContact}</a>
    <a href="../${otherLang}/privacy.html" hreflang="${otherLang}" lang="${otherLang}">${languageNames[otherLang]}</a></nav>
  <h1>${notice.title}</h1>
  <p>${notice.intro}</p>
  <nav class="notice-contents" aria-label="${notice.contents}">
    <strong>${notice.contents}</strong>
    <ol>${notice.sections.map(s => `<li><a href="#${s.id}">${s.title}</a></li>`).join('\n')}</ol>
  </nav>
  ${sections.join('\n')}
</main></body>
</html>\n`;
}

export function renderPage({ page, lang, locale = lang, copy, homeTemplate, legacy = false }) {
  const home = page === 'index';
  const base = legacy ? './' : '../';
  const styles = ['style', ...(!home ? ['subpage'] : []), ...(page === 'contact' ? ['contact-form'] : []), 'design', ...(home ? ['fiber-hero'] : [])];
  const number = ['about', 'materials', 'contact'].indexOf(page) + 1;
  const product = fibers[page]?.[lang];
  const detail = product ?? copy[page];
  const content = home ? homeTemplate.replace(/\{\{(photo:)?(\w+)\}\}/g, (_, photo, key) => {
    if (photo) return categoryPhoto(key, copy, base);
    if (key === 'base') return base;
    if (key === 'solution1Item1') return fiberLink(glass, copy[key]);
    if (key === 'solution1Item2') return fiberLink(carbon, copy[key]);
    if (typeof copy[key] !== 'string') throw new Error(`Missing ${lang} home text: ${key}`);
    return copy[key];
  }) : `<section class="sub-hero"><div><p class="eyebrow light">${detail.label ?? copy.materials.label}</p>
    <h1${product ? ' itemprop="name"' : ''}>${detail.title}</h1><p${product ? ' itemprop="description"' : ''}>${detail.intro}</p></div>
    ${legacy ? `<span class="sub-page-index">0${number}</span>` : ''}</section>
    ${product ? fiberDetails(page, lang, copy) : subpages[page](copy, base, locale)}`;
  return `<!doctype html>
<html lang="${lang}"${legacy ? '' : ' class="localized"'}>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  ${searchHead(page, lang, copy, locale)}
  ${page === 'contact' ? '<meta name="contact-api-endpoint" content="https://intronglobal.dlwnsdn0825.workers.dev/api/contact">\n  <meta name="turnstile-site-key" content="0x4AAAAAAFjywf3QmdMdLC9p">' : ''}
  <link rel="icon" type="image/png" href="${base}assets/favicon.png">
  ${styles.map(name => `<link rel="stylesheet" href="${base}${name}.css">`).join('\n  ')}
</head>
<body data-page="${page}">
<script${home ? ` data-scene-src="${base}intro-scene.js"` : ' defer'} src="${base}intro.js"></script>
<div class="site-shell${home ? '' : ' sub-shell'}"${home ? '' : ' id="top"'}>
  ${header(copy, page, locale, base)}
  <main${product ? ' itemscope itemtype="https://schema.org/Product"' : ''}>${content}</main>
  ${footer(copy, page, base, legacy)}
</div>
${page === 'contact' ? `<script src="${base}contact-api.js"></script>` : ''}
<script src="${base}app.js"></script>
</body>
</html>\n`;
}
