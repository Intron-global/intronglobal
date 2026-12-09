import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderInquiryPrivacy, renderPage } from '../site/pages.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = path.join(root, 'dist');
const homeTemplate = await readFile(path.join(root, 'site/home.html'), 'utf8');
const content = JSON.parse(await readFile(path.join(root, 'site/content.json'), 'utf8'));
const pages = new Map();
for (const lang of ['en', 'ko']) {
  pages.set(`${lang}/privacy.html`, renderInquiryPrivacy(lang, content[lang]));
  for (const page of ['index', 'about', 'materials', 'contact']) {
    const options = { page, lang, copy: content[lang], homeTemplate };
    pages.set(`${lang}/${page}.html`, renderPage(options));
    if (lang === 'en' && page !== 'index') {
      pages.set(`${page}.html`, renderPage({ ...options, legacy: true }));
    }
  }
}

// Only the generated dist directory is published.
await rm(output, { recursive: true, force: true });
await cp(path.join(root, 'public'), output, { recursive: true });
for (const file of await readdir(output)) {
  if (file.endsWith('.html')) pages.set(file, await readFile(path.join(output, file), 'utf8'));
}

const hashes = new Map();
for (const [file, html] of pages) {
  const directory = path.dirname(path.join(output, file));
  let versioned = html;
  for (const [attribute, name, url] of html.matchAll(/\b(href|src)="([^"]+?\.(?:css|js))(?:\?[^"]*)?"/g)) {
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
