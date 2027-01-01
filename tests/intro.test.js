import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../public/intro.js', import.meta.url), 'utf8');

// Each call loads a new document. Only the tab's storage survives navigation.
function newTab() {
  const values = new Map();
  return function visit({ page = 'index', lang = 'ko', hash = '', type = 'navigate',
    reduced = false, embedded = false, blocked = false } = {}) {
    const started = new Error('Stop before rendering the intro');
    const window = {
      document: {
        documentElement: { lang },
        body: { dataset: { page } },
        createElement(tag) {
          assert.equal(tag, 'canvas');
          throw started;
        }
      },
      location: { hash, pathname: '/' + lang + '/' + page + '.html' },
      performance: { getEntriesByType: name => name === 'navigation' && type ? [{ type }] : [] },
      matchMedia: query => ({ matches: reduced && query === '(prefers-reduced-motion: reduce)' }),
      get sessionStorage() {
        if (blocked) throw new Error('Storage unavailable');
        return {
          getItem: key => values.get(key) ?? null,
          setItem: (key, value) => values.set(key, String(value))
        };
      }
    };
    window.window = window.self = window;
    window.top = embedded ? {} : window;
    try {
      vm.runInNewContext(source, window);
      return false;
    } catch (error) {
      if (error === started) return true;
      throw error;
    }
  };
}

test('새 탭마다 첫 홈 방문에서만 인트로를 재생하고 국문과 영문은 방문 기록을 공유한다', () => {
  const visit = newTab();
  assert.equal(visit(), true);
  assert.equal(visit({ type: 'reload' }), false);
  assert.equal(visit({ lang: 'en' }), false);
  assert.equal(visit(), false);
  assert.equal(newTab()({ lang: 'en' }), true);
});

for (const [name, options] of [
  ['새로고침', { type: 'reload' }],
  ['뒤로 가기', { type: 'back_forward' }],
  ['동작 줄이기', { reduced: true }],
  ['섹션 바로가기', { hash: '#network' }],
  ['상세 페이지', { page: 'materials' }]
]) {
  test(`첫 방문 조건이 ‘${name}’인 경우 이후 홈 이동에서도 인트로를 건너뛴다`, () => {
    const visit = newTab();
    assert.equal(visit(options), false);
    assert.equal(visit(), false);
  });
}

test('세션 저장소가 차단되거나 다른 창에 삽입된 경우 인트로를 건너뛴다', () => {
  assert.equal(newTab()({ blocked: true }), false);
  assert.equal(newTab()({ embedded: true }), false);
});

test('탐색 기록 API에 항목이 없어도 첫 방문은 한 번 재생한다', () => {
  const visit = newTab();
  assert.equal(visit({ type: null }), true);
  assert.equal(visit({ type: null }), false);
});

function loadIntro(t) {
  const events = new EventTarget();
  const canvas = Object.assign(new EventTarget(), { style: {}, setAttribute() {}, remove: t.mock.fn() });
  const bundle = { remove() {} };
  const scene = { draw: t.mock.fn(), dispose: t.mock.fn() };
  const createScene = t.mock.fn(() => scene);
  const frames = new Map();
  let id = 0;
  const window = {
    AbortController, URL, WebGL2RenderingContext: class {}, Image: class { async decode() {} },
    document: {
      currentScript: { src: 'https://example.org/intro.js', dataset: { sceneSrc: 'scene.js' } },
      body: { dataset: { page: 'index' }, append() {} }, head: { append() {} },
      createElement: tag => tag === 'canvas' ? canvas : bundle
    },
    sessionStorage: { getItem() {}, setItem() {} }, location: { hash: '' },
    performance: { getEntriesByType: () => [{ type: 'navigate' }] },
    matchMedia: () => new EventTarget(), addEventListener: events.addEventListener.bind(events),
    setTimeout() {}, clearTimeout() {},
    requestAnimationFrame(fn) { frames.set(++id, fn); return id; },
    cancelAnimationFrame(key) { frames.delete(key); }
  };
  window.window = window.self = window.top = window;
  vm.runInNewContext(source, window);
  return {
    canvas, createScene, scene, frames,
    skip: () => events.dispatchEvent(new Event('pointerdown')),
    async ready() {
      window.IntronIntro = { createScene };
      bundle.onload();
      await new Promise(resolve => setImmediate(resolve));
    },
    tick(now) {
      assert.equal(frames.size, 1);
      const [[key, draw]] = frames;
      frames.delete(key);
      draw(now);
    }
  };
}

test('Three.js 장면은 한 번에 한 프레임만 예약하고 사라진 뒤 리소스를 해제한다', async t => {
  const intro = loadIntro(t);
  await intro.ready();
  assert.equal(intro.createScene.mock.callCount(), 1);
  intro.tick(0);
  intro.tick(4000);
  assert.equal(intro.scene.draw.mock.calls.at(-1).arguments[0], 4);
  assert.ok(intro.canvas.style.opacity > 0 && intro.canvas.style.opacity < 1);
  intro.tick(4250);
  assert.equal(intro.frames.size, 0);
  assert.equal(intro.canvas.remove.mock.callCount(), 1);
  assert.equal(intro.scene.dispose.mock.callCount(), 1);
});

test('번들 로딩 중 건너뛰면 뒤늦게 Three.js 장면이 시작되지 않는다', async t => {
  const intro = loadIntro(t);
  intro.skip();
  assert.equal(intro.canvas.remove.mock.callCount(), 1);
  await intro.ready();
  assert.equal(intro.createScene.mock.callCount(), 0);
  assert.equal(intro.frames.size, 0);
});
