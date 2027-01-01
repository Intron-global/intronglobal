import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { categoryImages, renderInquiryPrivacy, renderPage } from '../site/pages.mjs';
import { corePages, languages, origin, searchPages, siteMap } from '../site/search.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = path.join(root, 'dist');
const headers = await readFile(path.join(root, 'public/_headers'), 'utf8');
const defaultHeaders = new Map();
let defaultRule = false;
for (const line of headers.split(/\r?\n/)) {
  if (!line.trim() || line.trimStart().startsWith('#')) continue;
  if (!/^\s/.test(line)) {
    defaultRule = line.trim() === '/*';
    continue;
  }
  const header = line.trim().match(/^([^:]+):\s*(.+)$/);
  if (defaultRule && header) defaultHeaders.set(header[1].toLowerCase(), header[2]);
}
const csp = defaultHeaders.get('content-security-policy');
const referrerPolicy = defaultHeaders.get('referrer-policy');
if (!csp || !referrerPolicy) throw new Error('The default _headers rule must define CSP and Referrer-Policy.');

// These directives need response headers or do not work in a meta policy.
// Keep HTTPS upgrades in the response header so HTTP localhost previews work.
const headerOnlyDirectives = new Set(['frame-ancestors', 'sandbox', 'report-uri', 'report-to', 'upgrade-insecure-requests']);
const metaCsp = csp.split(';').map(value => value.trim()).filter(value =>
  value && !headerOnlyDirectives.has(value.split(/\s/, 1)[0].toLowerCase())).join('; ');
const escapeAttribute = value => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const securityMeta = `<meta http-equiv="Content-Security-Policy" content="${escapeAttribute(metaCsp)}">\n  <meta name="referrer" content="${escapeAttribute(referrerPolicy)}">`;

function protectHtml(html, file) {
  const opening = html.match(/<head\b[^>]*>\s*(?:<meta\b[^>]*\bcharset\s*=\s*[^>]+>\s*)?/i);
  if (!opening) throw new Error(`Missing HTML head: ${file}`);
  const guard = path.posix.relative(path.posix.dirname(file), 'frame-guard.js');
  const verification = path.posix.basename(file) === 'index.html'
    ? '<meta name="google-site-verification" content="L_m2B5weEBujbRgmj63JWggZfWmbs-VHI0vBZ7IVnGM">\n  '
    : '';
  return html.replace(opening[0], `${opening[0]}${securityMeta}\n  ${verification}<script src="${guard}"></script>\n  `);
}

const homeTemplate = await readFile(path.join(root, 'site/home.html'), 'utf8');
const content = JSON.parse(await readFile(path.join(root, 'site/content.json'), 'utf8'));
const pages = new Map();
for (const locale of [...languages, 'en-kr']) {
  // The two English editions share all copy, but link to different translations.
  const lang = locale === 'en-kr' ? 'en' : locale;
  pages.set(`${locale}/privacy.html`, renderInquiryPrivacy(lang, content[lang], locale));
  for (const page of searchPages) {
    const options = { page, lang, locale, copy: content[lang], homeTemplate };
    pages.set(`${locale}/${page}.html`, renderPage(options));
    if (locale === 'en' && corePages.includes(page) && page !== 'index') {
      pages.set(`${page}.html`, renderPage({ ...options, legacy: true }));
    }
  }
}

// Only the generated dist directory is published.
await rm(output, { recursive: true, force: true });
await cp(path.join(root, 'public'), output, { recursive: true });
await writeFile(path.join(output, 'sitemap.xml'), siteMap(categoryImages));
await writeFile(path.join(output, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`);
// Keep Three.js out of the normal page scripts. Only a first visit requests it.
const threeLicense = await readFile(new URL('../LICENSE', import.meta.resolve('three')), 'utf8');
await build({
  entryPoints: [path.join(root, 'site/intro-scene.js')],
  outfile: path.join(output, 'intro-scene.js'),
  bundle: true, format: 'iife', globalName: 'IntronIntro', minify: true, target: 'es2020',
  banner: { js: '/*!\n' + threeLicense + '\n*/' }
});
async function collectStaticPages(directory = output) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) await collectStaticPages(file);
    else if (entry.isFile() && entry.name.endsWith('.html')) {
      pages.set(path.relative(output, file).split(path.sep).join('/'), await readFile(file, 'utf8'));
    }
  }
}
await collectStaticPages();

const hashes = new Map();
for (const [file, html] of pages) {
  const directory = path.dirname(path.join(output, file));
  let versioned = protectHtml(html, file);
  for (const [attribute, name, url] of versioned.matchAll(/\b(href|src|data-scene-src)="([^"]+?\.(?:css|js))(?:\?[^"]*)?"/g)) {
    if (/^(?:[a-z]+:|\/\/)/i.test(url)) continue;
    const asset = url.startsWith('/') ? path.join(output, url) : path.resolve(directory, url);
    if (path.relative(output, asset).startsWith('..')) throw new Error(`Invalid asset path: ${url}`);
    if (!hashes.has(asset)) {
      hashes.set(asset, createHash('sha256').update(await readFile(asset)).digest('hex').slice(0, 12));
    }
    versioned = versioned.replace(attribute, `${name}="${url}?v=${hashes.get(asset)}"`);
  }
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(output, file), versioned);
}
console.log(`Built ${pages.size} HTML pages in dist/.`);
