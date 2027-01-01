import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import worker from '../src/index.js';

const origin = 'https://www.intronglobal.co.kr';
const env = {
  ALLOWED_ORIGINS: origin,
  ASSETS: { fetch: request => new Response(new URL(request.url).pathname) }
};
function visit(path, country, method = 'GET') {
  const request = new Request(origin + path, {
    method, headers: { Origin: origin, 'Accept-Language': 'de', 'CF-IPCountry': 'KR' }
  });
  if (country) request.cf = { country };
  return worker.fetch(request, env);
}

test('모든 국가는 영어로 시작하며 한국만 KR/EN 전환이 있는 영어 버전을 사용한다', async () => {
  const config = JSON.parse(readFileSync(new URL('../wrangler.jsonc', import.meta.url)));
  for (const path of ['/', '/index.html', '/api/*']) assert.ok(config.assets.run_worker_first.includes(path));
  for (const [country, locale] of [['KR','en-kr'], ['DE','en'], ['US','en'], ['XX','en'], [null,'en']]) {
    for (const path of ['/', '/index.html']) {
      const result = await visit(path + '?src=mail', country);
      assert.equal(result.status, 302);
      assert.equal(result.headers.get('Location'), '/' + locale + '/?src=mail');
      assert.match(result.headers.get('Cache-Control'), /no-store/);
    }
    const api = await visit('/api/language', country);
    assert.equal(api.headers.get('Access-Control-Allow-Origin'), origin);
    assert.match(api.headers.get('Cache-Control'), /no-store/);
    assert.deepEqual(await api.json(), { locale });
  }
  assert.equal((await visit('/api/language', 'KR', 'POST')).status, 405);
});

test('언어별 주소와 정적 리소스는 접속 국가에 관계없이 유지된다', async () => {
  for (const path of ['/ko/', '/en-kr/', '/en-kr/contact.html', '/en/', '/de/', '/de/materials.html', '/ko/privacy.html', '/app.js']) {
    for (const country of ['KR', 'DE']) assert.equal(await (await visit(path, country)).text(), path);
  }
});

test('GitHub Pages 진입 시 쿼리와 앵커를 보존하고 조회 실패나 시간 초과 시 영어로 연다', async () => {
  const source = readFileSync(new URL('../public/entry.js', import.meta.url), 'utf8');
  for (const [input, expected] of [['en-kr','en-kr'], ['ko','en'], ['en','en'], ['de','en'], ['https://example.org','en'], ['timeout','en'], ['offline','en']]) {
    const targets = [];
    let timeout;
    let endpoint;
    await vm.runInNewContext(source, {
      window: {}, AbortController,
      location: { search: '?via=ad', hash: '#network', replace: path => targets.push(path) },
      setTimeout(callback) { timeout = callback; }, clearTimeout() {},
      async fetch(url, { signal }) {
        endpoint = url;
        if (input === 'timeout') { timeout(); signal.throwIfAborted(); }
        if (input === 'offline') throw new Error('offline');
        return Response.json({locale: input});
      }
    });
    assert.equal(endpoint, 'https://intronglobal.dlwnsdn0825.workers.dev/api/language');
    assert.deepEqual(targets, [expected + '/?via=ad#network']);
  }
});
