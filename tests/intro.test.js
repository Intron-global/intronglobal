import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../public/intro.js', import.meta.url), 'utf8');

test('새 탭마다 첫 홈 방문에서만 인트로를 재생하고 국문과 영문은 방문 기록을 공유한다', async t => {
  const values = new Map();
  const intro = loadIntro(t, { values });
  await intro.ready();
  assert.equal(values.size, 0);
  intro.tick(0);
  assert.equal(loadIntro(t, { values, lang: 'en' }).started, false);
  assert.equal(loadIntro(t, { values, type: 'reload' }).started, false);
  assert.equal(loadIntro(t, { values }).started, false);
  assert.equal(loadIntro(t, { lang: 'en' }).started, true);
});

for (const [name, options] of [
  ['새로고침', { type: 'reload' }],
  ['뒤로 가기', { type: 'back_forward' }],
  ['동작 줄이기', { reduced: true }],
  ['상세 페이지', { page: 'materials' }]
]) {
  test(`첫 방문 조건이 ‘${name}’인 경우 이후 홈 이동에서도 인트로를 건너뛴다`, t => {
    const values = new Map();
    assert.equal(loadIntro(t, { values, ...options }).started, false);
    assert.equal(loadIntro(t, { values }).started, false);
  });
}

test('새 창에서 홈의 취급품목 바로가기를 열어도 한 번 재생하고 새로고침 때는 건너뛴다', async t => {
  const values = new Map();
  const intro = loadIntro(t, { values, hash: '#portfolio' });
  await intro.ready();
  intro.tick(0);
  assert.equal(loadIntro(t, { values, hash: '#portfolio', type: 'reload' }).started, false);
  assert.equal(loadIntro(t, { values, hash: '#network' }).started, false);
});

test('세션 저장소가 차단되거나 다른 창에 삽입된 경우 인트로를 건너뛴다', t => {
  assert.equal(loadIntro(t, { blocked: true }).started, false);
  assert.equal(loadIntro(t, { embedded: true }).started, false);
});

test('탐색 기록 API에 항목이 없어도 첫 방문은 한 번 재생한다', async t => {
  const values = new Map();
  const intro = loadIntro(t, { values, type: null });
  await intro.ready();
  intro.tick(0);
  assert.equal(loadIntro(t, { values, type: null }).started, false);
});

// Sharing the storage Map between loads simulates navigation in one tab.
function loadIntro(t, { values = new Map(), page = 'index', lang = 'ko', hash = '',
  type = 'navigate', reduced = false, embedded = false, blocked = false, hidden = false } = {}) {
  const events = new EventTarget();
  const gradient = { addColorStop() {} };
  const context = {
    scale() {}, translate() {}, save() {}, restore() {}, fillRect() {}, beginPath() {},
    bezierCurveTo() {}, moveTo() {}, stroke() {}, fillText: t.mock.fn(), drawImage: t.mock.fn(),
    createRadialGradient: () => gradient, createLinearGradient: () => gradient
  };
  const canvas = Object.assign(new EventTarget(), {
    style: {}, clientWidth: 390, clientHeight: 844, setAttribute() {}, remove: t.mock.fn(),
    getContext: () => context
  });
  const bundle = { remove() {} };
  const scene = { draw: t.mock.fn(), dispose: t.mock.fn() };
  const createScene = t.mock.fn(() => scene);
  const frames = new Map(), timers = new Map();
  let id = 0;
  const window = {
    AbortController, URL, WebGL2RenderingContext: class {}, Image: class { async decode() {} },
    document: Object.assign(new EventTarget(), {
      documentElement: { lang }, hidden,
      currentScript: { src: 'https://example.org/intro.js', dataset: { sceneSrc: 'scene.js' } },
      body: { dataset: { page }, append: t.mock.fn() }, head: { append() {} },
      createElement: tag => tag === 'canvas' ? canvas : bundle
    }),
    get sessionStorage() {
      if (blocked) throw new Error('Storage unavailable');
      return { getItem: k => values.get(k), setItem: (k, v) => values.set(k, v) };
    },
    location: { hash }, performance: { getEntriesByType: () => type ? [{ type }] : [] },
    matchMedia: () => Object.assign(new EventTarget(), { matches: reduced }),
    addEventListener: events.addEventListener.bind(events),
    setTimeout(fn, ms) { timers.set(++id, { fn, ms }); return id; },
    clearTimeout(key) { timers.delete(key); },
    requestAnimationFrame(fn) { frames.set(++id, fn); return id; },
    cancelAnimationFrame(key) { frames.delete(key); }
  };
  window.window = window.self = window;
  window.top = embedded ? {} : window;
  vm.runInNewContext(source, window);
  return {
    canvas, createScene, scene, frames, events, timers, context,
    started: window.document.body.append.mock.callCount() > 0,
    hide(value) {
      window.document.hidden = value;
      window.document.dispatchEvent(new Event('visibilitychange'));
    },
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
  const values = new Map();
  const intro = loadIntro(t, { values });
  intro.skip();
  assert.equal(intro.canvas.remove.mock.callCount(), 1);
  assert.equal(values.size, 1);
  await intro.ready();
  assert.equal(intro.createScene.mock.callCount(), 0);
  assert.equal(intro.frames.size, 0);
});

test('창 초기 크기와 주소 표시줄 높이가 바뀌어도 재생을 계속한다', async t => {
  const intro = loadIntro(t);
  intro.events.dispatchEvent(new Event('resize'));
  await intro.ready();
  intro.tick(0);
  intro.events.dispatchEvent(new Event('resize'));
  intro.tick(1000);
  assert.equal(intro.scene.draw.mock.calls.at(-1).arguments[0], 1);
  assert.equal(intro.canvas.remove.mock.callCount(), 0);
});

test('숨겨진 탭은 화면에 나타날 때 시작하고 숨긴 시간은 재생 시간에서 제외한다', async t => {
  const intro = loadIntro(t, { hidden: true });
  await intro.ready();
  assert.equal(intro.createScene.mock.callCount(), 0);
  assert.equal(intro.timers.size, 0);
  intro.hide(false);
  intro.tick(6000);
  intro.tick(7300);
  intro.hide(true);
  assert.equal(intro.frames.size, 0);
  assert.equal(intro.timers.size, 0);
  intro.hide(false);
  intro.tick(19000);
  assert.equal(intro.scene.draw.mock.calls.at(-1).arguments[0], 1.3);
  intro.tick(21950);
  assert.equal(intro.canvas.remove.mock.callCount(), 1);
});

test('번들과 이미지가 지연돼도 경량 오프닝을 한 번만 재생한다', async t => {
  const intro = loadIntro(t);
  const [{ ms, fn }] = intro.timers.values();
  assert.equal(ms, 1500);
  fn();
  intro.tick(0);
  intro.tick(1200);
  assert.ok(intro.context.fillText.mock.calls.some(call => call.arguments[0] === 'INTRON'));
  await intro.ready();
  assert.equal(intro.createScene.mock.callCount(), 0);
  intro.tick(2100);
  assert.equal(intro.canvas.remove.mock.callCount(), 1);
  assert.equal(intro.timers.size, 0);
});

test('첫 프레임 전에 페이지를 떠나면 재생한 것으로 기록하지 않는다', async t => {
  const values = new Map();
  const intro = loadIntro(t, { values });
  intro.events.dispatchEvent(new Event('pagehide'));
  await intro.ready();
  assert.equal(values.size, 0);
  assert.equal(loadIntro(t, { values }).started, true);
});
