const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const MAX_DAILY_LIMIT = 1000;

export function deliveryBudgetLimits(env) {
  const minute = Number(env.CONTACT_BUDGET_MINUTE_LIMIT);
  const day = Number(env.CONTACT_BUDGET_DAY_LIMIT);
  if (!Number.isInteger(minute) || !Number.isInteger(day)
    || minute < 1 || day < minute || day > MAX_DAILY_LIMIT) {
    throw new Error("INVALID_DELIVERY_BUDGET_LIMITS");
  }
  return { minute, day };
}

// One strongly consistent object per sending account. Store attempt timestamps
// only: no visitor addresses, IPs, message bodies, tokens or request identifiers.
export class ContactDeliveryBudget {
  constructor(state, env) {
    this.storage = state.storage;
    this.env = env;
  }

  async fetch(request) {
    if (request.method !== "POST" || new URL(request.url).pathname !== "/reserve") {
      return new Response(null, { status: 405 });
    }
    const limits = deliveryBudgetLimits(this.env);
    const now = Date.now();
    const result = await this.storage.transaction(async (transaction) => {
      const stored = await transaction.get("budget");
      if (stored && (!Array.isArray(stored.attempts)
        || stored.attempts.length > MAX_DAILY_LIMIT
        || !stored.attempts.every(Number.isSafeInteger))) {
        throw new Error("INVALID_DELIVERY_BUDGET_STATE");
      }
      const state = stored || { attempts: [], notifiedUntil: 0, blockedUntil: 0 };
      const attempts = state.attempts.filter((time) => time > now - DAY_MS).sort((a, b) => a - b);
      const recent = attempts.filter((time) => time > now - MINUTE_MS);
      const dayLimited = attempts.length >= limits.day;
      const minuteLimited = recent.length >= limits.minute;
      if (dayLimited || minuteLimited) {
        const retryAt = Math.max(
          dayLimited ? attempts[attempts.length - limits.day] + DAY_MS : 0,
          minuteLimited ? recent[recent.length - limits.minute] + MINUTE_MS : 0
        );
        const alert = state.blockedUntil !== retryAt ? "DELIVERY_BUDGET_EXHAUSTED" : undefined;
        if (alert) {
          await transaction.put("budget", { ...state, attempts, blockedUntil: retryAt });
        }
        return { allowed: false, retryAfter: Math.max(1, Math.ceil((retryAt - now) / 1000)), alert };
      }

      // Reserve before contacting Gmail. Failed/uncertain sends still consume
      // budget, since a timeout cannot prove Google did not accept the message.
      attempts.push(now);
      const alert = attempts.length >= Math.ceil(limits.day * 0.8) && state.notifiedUntil <= now
        ? "DELIVERY_BUDGET_NEAR_LIMIT" : undefined;
      await transaction.put("budget", {
        attempts,
        notifiedUntil: alert ? now + DAY_MS : state.notifiedUntil,
        blockedUntil: 0
      });
      return { allowed: true, alert };
    });
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  }
}
