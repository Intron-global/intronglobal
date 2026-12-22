import assert from "node:assert/strict";
import test from "node:test";
import { ContactDeliveryBudget } from "../src/delivery-budget.js";

function memoryStorage() {
  const values = new Map();
  let pending = Promise.resolve();
  return {
    transaction(operation) {
      const result = pending.then(() => operation({
        get: async (key) => structuredClone(values.get(key)),
        put: async (key, value) => { values.set(key, structuredClone(value)); }
      }));
      pending = result.catch(() => {});
      return result;
    }
  };
}

const limits = { CONTACT_BUDGET_MINUTE_LIMIT: "10", CONTACT_BUDGET_DAY_LIMIT: "100" };
const reserve = async (budget) => (await budget.fetch(new Request("https://budget/reserve", { method: "POST" }))).json();

test("전체 예산은 재시작 후에도 유지되고 1분과 24시간이 지난 시점부터만 회복한다", async (t) => {
  const start = Date.UTC(2026, 11, 22, 23, 59, 30);
  let now = start;
  t.mock.method(Date, "now", () => now);
  const storage = memoryStorage();
  let budget = new ContactDeliveryBudget({ storage }, limits);
  for (let minute = 0; minute < 10; minute++) {
    now = start + minute * 60_000;
    for (let attempt = 0; attempt < 10; attempt++) assert.equal((await reserve(budget)).allowed, true);
    const blocked = await reserve(budget);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.retryAfter, minute === 9 ? 85_860 : 60);
    budget = new ContactDeliveryBudget({ storage }, limits);
    assert.equal((await reserve(budget)).allowed, false);
  }
  now = start + 24 * 60 * 60_000 - 1;
  assert.equal((await reserve(budget)).allowed, false);
  now++;
  for (let attempt = 0; attempt < 10; attempt++) assert.equal((await reserve(budget)).allowed, true);
  assert.equal((await reserve(budget)).allowed, false);
});

test("두 한도에 모두 걸리면 나중에 풀리는 시점까지 대기한다", async (t) => {
  let now = 0;
  t.mock.method(Date, "now", () => now);
  const budget = new ContactDeliveryBudget({ storage: memoryStorage() }, {
    CONTACT_BUDGET_MINUTE_LIMIT: "2", CONTACT_BUDGET_DAY_LIMIT: "3"
  });
  await reserve(budget);
  now = 86_400_000 - 1000;
  await reserve(budget);
  await reserve(budget);
  assert.equal((await reserve(budget)).retryAfter, 60);
  now += 60_000;
  assert.equal((await reserve(budget)).allowed, true);
});

test("저장소 경고는 80% 도달과 소진 때만 생성하고 반복 차단에서는 중복하지 않는다", async (t) => {
  t.mock.method(Date, "now", () => 1_000_000);
  const budget = new ContactDeliveryBudget({ storage: memoryStorage() }, {
    CONTACT_BUDGET_MINUTE_LIMIT: "10", CONTACT_BUDGET_DAY_LIMIT: "10"
  });
  const results = [];
  for (let index = 0; index < 12; index++) results.push(await reserve(budget));
  assert.equal(results[7].alert, "DELIVERY_BUDGET_NEAR_LIMIT");
  assert.equal(results[10].alert, "DELIVERY_BUDGET_EXHAUSTED");
  assert.equal(results[11].alert, undefined);
  assert.equal(results.filter((result) => result.allowed).length, 10);
  assert.equal(results.filter((result) => result.alert).length, 2);
});

test("잘못된 한도와 손상된 저장 상태를 정상 예산으로 초기화하지 않는다", async () => {
  const invalidLimits = new ContactDeliveryBudget({ storage: memoryStorage() }, {
    CONTACT_BUDGET_MINUTE_LIMIT: "10", CONTACT_BUDGET_DAY_LIMIT: "0"
  });
  await assert.rejects(reserve(invalidLimits), /INVALID_DELIVERY_BUDGET_LIMITS/);
  const corrupted = new ContactDeliveryBudget({ storage: {
    transaction: (operation) => operation({ get: async () => ({ attempts: "corrupt" }) })
  } }, limits);
  await assert.rejects(reserve(corrupted), /INVALID_DELIVERY_BUDGET_STATE/);
});
