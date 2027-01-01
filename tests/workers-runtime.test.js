import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { Miniflare } from 'miniflare';

test('실제 Workers 실행 환경에서 Google 인증 요청을 구성하며 리디렉션을 따라가지 않는다', async () => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const entry = `
    import { getGmailAuthorization, GMAIL_SEND_SCOPE } from './src/gmail.js';
    export default { async fetch() {
      const modes = [];
      const mockGoogle = async (url, options) => {
        // Use workerd's actual Request constructor to detect unsupported options.
        const request = new Request(url, options);
        modes.push(request.redirect);
        return Response.json(url.includes('/token')
          ? { access_token:'test-token', token_type:'Bearer', scope:'openid email ' + GMAIL_SEND_SCOPE }
          : { email:'intron1101@gmail.com', email_verified:true });
      };
      try {
        await getGmailAuthorization({
          GMAIL_CLIENT_ID:'test.apps.googleusercontent.com', GMAIL_CLIENT_SECRET:'test-secret',
          GMAIL_REFRESH_TOKEN:'test-refresh', GMAIL_ACCOUNT_EMAIL:'intron1101@gmail.com',
          CONTACT_TO_EMAIL:'intronglobal.info@gmail.com'
        }, mockGoogle);
        return Response.json({ok:true,modes});
      } catch (error) { return Response.json({ok:false,code:error.code}, {status:500}); }
    }};
  `;
  const runtime = new Miniflare({
    telemetry: { enabled:false },
    workers: [{
      config: {
        name:'gmail-runtime-check',
        compatibilityDate:'2026-09-10',
        manifest: {
          mainModule:'runtime-entry.js',
          modulesRoot:root,
          modules: {
            'runtime-entry.js': {type:'esm',contents:entry},
            ...Object.fromEntries(['src/gmail.js','src/email.js','src/validation.js'].map(file => [file,{type:'esm',contents:readFileSync(path.join(root,file),'utf8')}]))
          }
        }
      },
      dev: {rootPath:root}
    }]
  });
  try {
    const response = await runtime.dispatchFetch('http://localhost/');
    const result = await response.json();
    assert.equal(response.status, 200, JSON.stringify(result));
    assert.deepEqual(result, {ok:true,modes:['manual','manual']});
  } finally {
    await runtime.dispose();
  }
});

function siteRuntime(name) {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const entry = `
    import worker from './src/index.js';
    export default { fetch(request) {
      return worker.fetch(request, {
        ALLOWED_ORIGINS:'https://intronglobal.co.kr',
        CONTACT_RATE_LIMITER:{limit:async () => ({success:true})}
      });
    }};
  `;
  return new Miniflare({
    telemetry: { enabled:false },
    workers: [{
      config: {
        name,
        compatibilityDate:'2026-09-10',
        manifest: {
          mainModule:'runtime-entry.js',
          modulesRoot:root,
          modules: {
            'runtime-entry.js': {type:'esm',contents:entry},
            ...Object.fromEntries(['src/index.js','src/gmail.js','src/email.js','src/validation.js','src/delivery-budget.js'].map(file => [file,{type:'esm',contents:readFileSync(path.join(root,file),'utf8')}]))
          }
        }
      },
      dev: {rootPath:root}
    }]
  });
}

test('Workers 런타임에서 한국·독일 접속에 대한 첫 화면과 GitHub Pages 언어 응답이 일치한다', async () => {
  const runtime = siteRuntime('language-runtime-check');
  try {
    for (const [country, locale] of [['KR', 'en-kr'], ['DE', 'en']]) {
      const options = {cf:{country}, redirect:'manual', headers:{Origin:'https://intronglobal.co.kr'}};
      const root = await runtime.dispatchFetch('http://localhost/?from=test', options);
      assert.equal(root.status, 302);
      assert.equal(root.headers.get('Location'), '/' + locale + '/?from=test');
      const api = await runtime.dispatchFetch('http://localhost/api/language', options);
      assert.equal(api.headers.get('Access-Control-Allow-Origin'), options.headers.Origin);
      assert.deepEqual(await api.json(), { locale });
    }
  } finally {
    await runtime.dispose();
  }
});

test('실제 Workers 실행 환경에서 길이 헤더 없는 과대 문의 본문을 거절한다', async () => {
  const runtime = siteRuntime('contact-body-runtime-check');
  try {
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(20 * 1024));
        controller.close();
      }
    });
    const response = await runtime.dispatchFetch('http://localhost/api/contact', {
      method:'POST',
      headers:{Origin:'https://intronglobal.co.kr','Content-Type':'application/json'},
      body,
      duplex:'half'
    });
    assert.equal(response.status, 413);
    assert.deepEqual(await response.json(), {ok:false,code:'BODY_TOO_LARGE'});
  } finally {
    await runtime.dispose();
  }
});

test('SQLite Durable Object에서 동시 발송 예약도 계정 전체 1분 예산을 넘지 못한다', async () => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const name = 'delivery-budget-runtime-check';
  const entry = `
    export { ContactDeliveryBudget } from './src/delivery-budget.js';
    export default { fetch(request, env) {
      const id = env.CONTACT_DELIVERY_BUDGET.idFromName('test-account');
      return env.CONTACT_DELIVERY_BUDGET.get(id).fetch('https://budget/reserve', {method:'POST',signal:AbortSignal.timeout(5000)});
    }};
  `;
  const runtime = new Miniflare({
    telemetry: { enabled:false },
    workers: [{
      config: {
        name, compatibilityDate:'2026-09-10',
        env: {
          CONTACT_BUDGET_MINUTE_LIMIT: {type:'json',value:'10'},
          CONTACT_BUDGET_DAY_LIMIT: {type:'json',value:'100'},
          CONTACT_DELIVERY_BUDGET: {type:'durable-object',worker:name,exportName:'ContactDeliveryBudget'}
        },
        exports: { ContactDeliveryBudget: {type:'durable-object',storage:'sqlite'} },
        manifest: {
          mainModule:'runtime-entry.js', modulesRoot:root,
          modules: {
            'runtime-entry.js': {type:'esm',contents:entry},
            'src/delivery-budget.js': {type:'esm',contents:readFileSync(path.join(root,'src/delivery-budget.js'),'utf8')}
          }
        }
      },
      dev: {rootPath:root,unsafeEphemeralDurableObjects:true}
    }]
  });
  try {
    const responses = await Promise.all(Array.from({length:30}, () => runtime.dispatchFetch('http://localhost/reserve')));
    const results = await Promise.all(responses.map(async (response) => {
      assert.equal(response.status,200, await response.clone().text());
      return response.json();
    }));
    assert.equal(results.filter((result) => result.allowed).length,10);
    assert.equal(results.filter((result) => !result.allowed).length,20);
    assert.equal(results.filter((result) => result.alert === 'DELIVERY_BUDGET_EXHAUSTED').length,1);
    assert.ok(results.filter((result) => !result.allowed).every((result) => result.retryAfter >= 1 && result.retryAfter <= 60));
  } finally {
    await runtime.dispose();
  }
});
