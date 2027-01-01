import { GmailDeliveryError, isGmailConfigured, sendGmail } from "./gmail.js";
import { splitCsv, validateContactPayload } from "./validation.js";
import { deliveryBudgetLimits } from "./delivery-budget.js";

export { ContactDeliveryBudget } from "./delivery-budget.js";

const MAX_BODY_BYTES = 16 * 1024;
const TURNSTILE_TIMEOUT_MS = 5000;
const DELIVERY_BUDGET_TIMEOUT_MS = 5000;

class ContactDependencyError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

async function withDeadline(operation, timeoutMs, code) {
  const controller = new AbortController();
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new ContactDependencyError(code));
    }, timeoutMs);
  });
  try {
    // Race the complete operation, including response JSON consumption. Abort
    // also cancels a real fetch; the race bounds providers that do not settle.
    return await Promise.race([operation(controller.signal), timeout]);
  } catch {
    throw new ContactDependencyError(code);
  } finally {
    clearTimeout(timer);
  }
}

const API_HEADERS = {
  "Cache-Control": "no-store",
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
  "Content-Type": "application/json; charset=utf-8",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff"
};

function response(status, body, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...API_HEADERS, ...extraHeaders }
  });
}

function isAllowedOrigin(request, env) {
  const origin = request.headers.get("Origin");
  return Boolean(origin && splitCsv(env.ALLOWED_ORIGINS).has(origin));
}

function withCors(result, request, env) {
  const headers = new Headers(result.headers);
  headers.set('Vary', 'Origin');
  if (isAllowedOrigin(request, env)) headers.set('Access-Control-Allow-Origin', request.headers.get('Origin'));
  return new Response(result.body, { status:result.status, headers });
}

function preflight(request, env) {
  if (!isAllowedOrigin(request, env)) return response(403, {ok:false,code:'ORIGIN_NOT_ALLOWED'});
  if (request.headers.get('Access-Control-Request-Method') !== 'POST') {
    return response(405, {ok:false,code:'METHOD_NOT_ALLOWED'}, {Allow:'POST, OPTIONS'});
  }
  const requestedHeaders = (request.headers.get('Access-Control-Request-Headers') || '').toLowerCase().split(',').map(value=>value.trim()).filter(Boolean);
  if (requestedHeaders.some(value=>value !== 'content-type')) return response(403, {ok:false,code:'HEADERS_NOT_ALLOWED'});
  return new Response(null, {status:204,headers:{
    ...API_HEADERS,
    'Access-Control-Allow-Methods':'POST',
    'Access-Control-Allow-Headers':'Content-Type',
    'Access-Control-Max-Age':'600'
  }});
}

async function verifyTurnstile(secret, token, ip, allowedHostnames) {
  const body = new FormData();
  body.set("secret", secret);
  body.set("response", token);
  if (ip !== "unknown") body.set("remoteip", ip);

  return withDeadline(async (signal) => {
    const verification = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      redirect: "manual",
      signal
    });
    if (!verification.ok) throw new Error("TURNSTILE_UNAVAILABLE");
    const result = await verification.json();
    return result?.success === true
      && result.action === "contact"
      && allowedHostnames.has(result.hostname);
  }, TURNSTILE_TIMEOUT_MS, "CHALLENGE_UNAVAILABLE");
}

function isDeliveryBudgetConfigured(env) {
  try {
    deliveryBudgetLimits(env);
    return typeof env.CONTACT_DELIVERY_BUDGET?.idFromName === "function"
      && typeof env.CONTACT_DELIVERY_BUDGET?.get === "function";
  } catch {
    return false;
  }
}

async function reserveDelivery(env) {
  return withDeadline(async (signal) => {
    const id = env.CONTACT_DELIVERY_BUDGET.idFromName(env.GMAIL_ACCOUNT_EMAIL);
    const result = await env.CONTACT_DELIVERY_BUDGET.get(id).fetch("https://delivery-budget/reserve", {
      method: "POST", signal
    });
    if (!result.ok) throw new Error("DELIVERY_BUDGET_UNAVAILABLE");
    const budget = await result.json();
    if (typeof budget?.allowed !== "boolean"
      || (!budget.allowed && (!Number.isInteger(budget.retryAfter) || budget.retryAfter < 1 || budget.retryAfter > 86_400))) {
      throw new Error("INVALID_DELIVERY_BUDGET_RESPONSE");
    }
    // Only fixed alert codes are logged, never the account, IP, input or
    // provider response. The object suppresses repeated alerts per limit window.
    if (["DELIVERY_BUDGET_NEAR_LIMIT", "DELIVERY_BUDGET_EXHAUSTED"].includes(budget.alert)) {
      console.warn("Contact delivery budget alert", { code: budget.alert });
    }
    return budget;
  }, DELIVERY_BUDGET_TIMEOUT_MS, "DELIVERY_BUDGET_UNAVAILABLE");
}

async function readLimitedBody(request) {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let bytesRead = 0;
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return text + decoder.decode();
      bytesRead += value.byteLength;
      if (bytesRead > MAX_BODY_BYTES) {
        await reader.cancel().catch(() => {});
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

async function handleContact(request, env) {
  if (!isAllowedOrigin(request, env)) return response(403, { ok: false, code: "ORIGIN_NOT_ALLOWED" });
  if (!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json")) {
    return response(415, { ok: false, code: "UNSUPPORTED_MEDIA_TYPE" });
  }

  const contentLength = Number(request.headers.get("Content-Length") || 0);
  if (contentLength > MAX_BODY_BYTES) return response(413, { ok: false, code: "BODY_TOO_LARGE" });

  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const rateLimit = await env.CONTACT_RATE_LIMITER.limit({ key: ip });
  if (!rateLimit.success) {
    return response(429, { ok: false, code: "RATE_LIMITED" }, { "Retry-After": "60" });
  }

  const rawBody = await readLimitedBody(request);
  if (rawBody === null) return response(413, { ok: false, code: "BODY_TOO_LARGE" });

  let input;
  try {
    input = JSON.parse(rawBody);
  } catch {
    return response(400, { ok: false, code: "INVALID_JSON" });
  }

  if (typeof input?.website === "string" && input.website.trim()) {
    return response(200, { ok: true });
  }

  const validated = validateContactPayload(input);
  if (!validated.ok) return response(400, { ok: false, code: validated.code });

  if (env.CONTACT_DELIVERY_ENABLED !== "true" || !env.TURNSTILE_SECRET || !isGmailConfigured(env)) {
    return response(503, { ok: false, code: "SERVICE_NOT_CONFIGURED" });
  }
  if (!isDeliveryBudgetConfigured(env)) {
    console.error("Contact dependency unavailable", { code: "DELIVERY_BUDGET_UNAVAILABLE" });
    return response(503, { ok: false, code: "DELIVERY_BUDGET_UNAVAILABLE" });
  }

  const challengeValid = await verifyTurnstile(
    env.TURNSTILE_SECRET,
    validated.value.turnstileToken,
    ip,
    splitCsv(env.ALLOWED_HOSTNAMES)
  );
  if (!challengeValid) return response(400, { ok: false, code: "CHALLENGE_FAILED" });

  const budget = await reserveDelivery(env);
  if (!budget.allowed) {
    return response(429, { ok: false, code: "DELIVERY_LIMIT_REACHED" }, { "Retry-After": String(budget.retryAfter) });
  }

  await sendGmail(validated.value, env);
  return response(200, { ok: true });
}

async function handleApi(request, env) {
    if (request.method === 'OPTIONS') return preflight(request, env);
    if (request.method !== "POST") {
      return response(405, { ok: false, code: "METHOD_NOT_ALLOWED" }, { "Allow": "POST, OPTIONS" });
    }

    try {
      return await handleContact(request, env);
    } catch (error) {
      if (error instanceof ContactDependencyError) {
        console.error("Contact dependency unavailable", { code: error.code });
        return response(503, { ok: false, code: error.code });
      }
      if (error instanceof GmailDeliveryError) {
        console.error("Contact mail delivery failed", { code: error.code, status: error.status, reason: error.reason });
        return response(502, { ok: false, code: "MAIL_SERVICE_ERROR" });
      }
      console.error("Contact API failed", { name: error?.name || "Error" });
      return response(500, { ok: false, code: "INTERNAL_ERROR" });
    }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/language' || url.pathname === '/' || url.pathname === '/index.html') {
      // Use the country calculated at the edge. Never accept a client-supplied IP.
      const locale = request.cf?.country === 'KR' ? 'en-kr' : 'en';
      if (url.pathname === '/api/language') {
        // The main site is hosted independently on GitHub Pages.
        const result = ['GET', 'HEAD'].includes(request.method)
          ? response(200, { locale })
          : response(405, { ok: false, code: 'METHOD_NOT_ALLOWED' }, { Allow: 'GET, HEAD' });
        return withCors(result, request, env);
      }
      if (request.method === 'GET' || request.method === 'HEAD') {
        return new Response(null, {
          status: 302,
          headers: { Location: `/${locale}/${url.search}`, 'Cache-Control': 'private, no-store' }
        });
      }
    }
    if (url.pathname !== '/api/contact') return env.ASSETS.fetch(request);
    return withCors(await handleApi(request, env), request, env);
  }
};
