import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import vm from 'node:vm';

const run = promisify(execFile);
const source = fileURLToPath(new URL('../', import.meta.url));

async function buildFixture(context, modify = async () => {}) {
  // The isolated build needs to resolve the installed bundler and Three.js.
  const temporaryParent = path.join(source, 'node_modules');
  const root = await mkdtemp(path.join(temporaryParent, 'intron-security-build-'));
  context.after(async () => {
    // Refuse recursive cleanup unless this is the directory allocated above.
    assert.equal(path.dirname(path.resolve(root)), temporaryParent);
    assert.ok(path.basename(root).startsWith('intron-security-build-'));
    await rm(root, { recursive: true, force: true });
  });
  await mkdir(path.join(root, 'scripts'));
  await Promise.all([
    cp(path.join(source, 'scripts/build-site.mjs'), path.join(root, 'scripts/build-site.mjs')),
    cp(path.join(source, 'public'), path.join(root, 'public'), { recursive: true }),
    cp(path.join(source, 'site'), path.join(root, 'site'), { recursive: true })
  ]);
  await modify(root);
  await run(process.execPath, ['scripts/build-site.mjs'], { cwd: root });
  return path.join(root, 'dist');
}

async function htmlFiles(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await htmlFiles(file));
    else if (entry.isFile() && entry.name.endsWith('.html')) files.push(file);
  }
  return files;
}

test('모든 게시 HTML에 리소스보다 앞선 CSP와 referrer 정책을 넣고 필요한 리소스를 허용한다', async context => {
  const output = await buildFixture(context, async root => {
    await mkdir(path.join(root, 'public/nested'));
    await writeFile(path.join(root, 'public/nested/static.html'), '<!doctype html><html><head><meta charset="utf-8"><title>Nested static page</title></head><body></body></html>');
  });
  const pages = await htmlFiles(output);
  const scene = await readFile(path.join(output, 'intro-scene.js'), 'utf8');
  assert.match(scene, /three\.js authors/);
  for (const lang of ['en', 'ko']) {
    const home = await readFile(path.join(output, lang, 'index.html'), 'utf8');
    assert.match(home, /data-scene-src="\.\.\/intro-scene\.js\?v=[0-9a-f]{12}"/);
    assert.doesNotMatch(home, /<script\s+src="[^"]*intro-scene\.js/);
    assert.match(home, /<script defer src="\.\.\/fiber-hero\.js\?v=[0-9a-f]{12}"/);
    assert.match(home, /href="\.\.\/fiber-hero\.css\?v=[0-9a-f]{12}"/);
    assert.match(home, /id="carbon-note">[^\n]+Toray Korea/);
    assert.ok(home.includes(lang === 'ko' ? '유리섬유 촙드 스트랜드' : 'Glass fiber chopped strands'));
    assert.doesNotMatch(home, /\b(?:OCF|FTA)\b/i);
    assert.equal(home.match(/class="fiber-choice"/g)?.length, 2);
    const other = await readFile(path.join(output, lang, 'about.html'), 'utf8');
    assert.doesNotMatch(other, /intro-scene\.js|fiber-hero\./);
  }
  assert.ok(pages.some(file => file.endsWith('static.html')));
  assert.ok(pages.some(file => file.endsWith('contact.html')));
  for (const file of pages) {
    const html = await readFile(file, 'utf8');
    const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1];
    assert.ok(head, file);
    assert.match(head, /^\s*<meta\b[^>]*charset[^>]*>\s*<meta http-equiv="Content-Security-Policy"/i, file);
    const policy = head.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/)?.[1];
    assert.ok(policy, file);
    assert.match(policy, /(?:^|; )default-src 'self'(?:;|$)/, file);
    assert.match(policy, /(?:^|; )script-src 'self' https:\/\/challenges\.cloudflare\.com(?:;|$)/, file);
    assert.match(policy, /(?:^|; )style-src 'self' https:\/\/fonts\.googleapis\.com(?:;|$)/, file);
    assert.match(policy, /(?:^|; )font-src 'self' https:\/\/fonts\.gstatic\.com data:(?:;|$)/, file);
    assert.match(policy, /(?:^|; )img-src 'self' data:(?:;|$)/, file);
    assert.match(policy, /(?:^|; )connect-src 'self' https:\/\/challenges\.cloudflare\.com https:\/\/intronglobal\.dlwnsdn0825\.workers\.dev(?:;|$)/, file);
    assert.match(policy, /(?:^|; )frame-src https:\/\/challenges\.cloudflare\.com(?:;|$)/, file);
    assert.match(policy, /(?:^|; )object-src 'none'(?:;|$)/, file);
    assert.match(policy, /(?:^|; )base-uri 'self'(?:;|$)/, file);
    assert.match(policy, /(?:^|; )form-action 'self'(?:;|$)/, file);
    assert.doesNotMatch(policy, /unsafe-inline|unsafe-eval|frame-ancestors|sandbox|report-uri|report-to|upgrade-insecure-requests/, file);
    const referrer = '<meta name="referrer" content="strict-origin-when-cross-origin">';
    assert.equal(head.split('http-equiv="Content-Security-Policy"').length - 1, 1, file);
    assert.equal(head.split('name="referrer"').length - 1, 1, file);
    assert.ok(head.indexOf(referrer) > head.indexOf('http-equiv="Content-Security-Policy"'), file);
    const resource = head.search(/<(?:link|script)\b|<meta\b[^>]*http-equiv="refresh"/i);
    assert.ok(head.indexOf(referrer) < resource, file);
    const guard = head.slice(resource).match(/^<script src="([^"]*frame-guard\.js)\?v=[0-9a-f]+"><\/script>/);
    assert.ok(guard, file);
    assert.equal(path.resolve(path.dirname(file), guard[1]), path.join(output, 'frame-guard.js'));
    assert.doesNotMatch(html, /<script\b(?![^>]*\bsrc=)[^>]*>|<style\b|\s(?:style|on[a-z]+)\s*=/i, file);
  }
  const responseHeaders = await readFile(path.join(output, '_headers'), 'utf8');
  assert.match(responseHeaders, /frame-ancestors 'none'/);
  assert.match(responseHeaders, /X-Frame-Options: DENY/);
  assert.match(responseHeaders, /upgrade-insecure-requests/);
  for (const header of ['X-Content-Type-Options: nosniff', 'Permissions-Policy: camera=()', 'Strict-Transport-Security: max-age=']) {
    assert.ok(responseHeaders.includes(header), header);
  }
});

test('외부 프레임에서 화면과 문의 입력을 차단하고 일반 창은 그대로 표시한다', async () => {
  const guard = await readFile(path.join(source, 'public/frame-guard.js'), 'utf8');
  const contact = await readFile(path.join(source, 'public/contact-api.js'), 'utf8');
  const window = {};
  window.self = window.top = window;
  const document = { documentElement: {} };
  vm.runInNewContext(guard, { window, document });
  assert.deepEqual(document.documentElement, {});
  window.top = {};
  vm.runInNewContext(guard, { window, document });
  assert.deepEqual(document.documentElement, { inert: true, hidden: true });
  document.querySelector = () => assert.fail('An embedded page must not initialize the form');
  vm.runInNewContext(contact, { window, document });
  window.IntronContactForm.render('ko');
});

test('HTML 폴백은 기본 _headers 규칙에서 가져오며 개별 경로 규칙과 섞이지 않는다', async context => {
  const output = await buildFixture(context, async root => {
    const file = path.join(root, 'public/_headers');
    const headers = await readFile(file, 'utf8');
    await writeFile(file, headers
      .replace("script-src 'self' https://challenges.cloudflare.com", "script-src 'self' https://challenges.cloudflare.com https://test-only.example")
      .replace('Referrer-Policy: strict-origin-when-cross-origin', 'Referrer-Policy: no-referrer')
      + '\n/private/*\n  Content-Security-Policy: default-src \'none\'\n  Referrer-Policy: unsafe-url\n');
  });
  for (const file of await htmlFiles(output)) {
    const html = await readFile(file, 'utf8');
    assert.match(html, /script-src 'self' https:\/\/challenges\.cloudflare\.com https:\/\/test-only\.example/);
    assert.match(html, /<meta name="referrer" content="no-referrer">/);
    assert.doesNotMatch(html, /default-src 'none'|content="unsafe-url"/);
  }
});
