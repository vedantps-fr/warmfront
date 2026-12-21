import { describe, expect, it } from "vitest";
import { buildAllocationPlan } from "./allocation";
import {
  addRequest,
  commitPlan,
  createDemoState,
  createEmptyState,
  decideRequest,
  getAvailable,
  getAvailableForRequest,
  getCommitted,
  loadState,
  recordCorrection,
  saveState,
  setFundTotal,
  STORAGE_KEY,
  withModelCorrection,
} from "./state";
import type { AppState, NewRequestInput } from "../types";

const emptyFlags = {
  noHeat: false,
  children: false,
  olderAdult: false,
  disability: false,
  medical: false,
};

function newInput(overrides: Partial<NewRequestInput> = {}): NewRequestInput {
  return {
    alias: "Test neighbor",
    rawText: "The furnace broke and there is no heat in the apartment today.",
    category: "heating",
    categorySource: "model",
    amountRequested: 120,
    householdSize: 1,
    urgency: "today",
    flags: { ...emptyFlags },
    ...overrides,
  };
}

function tinyState(fund: number): AppState {
  return { ...createEmptyState(fund), modelCorrections: {} };
}

describe("demo state", () => {
  it("seeds six pending requests, a funded pool and a matching audit trail", () => {
    const state = createDemoState(new Date("2026-12-22T00:00:00.000Z"));
    expect(state.fundTotal).toBe(2400);
    expect(state.requests).toHaveLength(6);
    expect(state.requests.every((request) => request.status === "pending")).toBe(true);
    expect(state.requests.every((request) => request.categorySource === "model")).toBe(true);
    expect(state.audit).toHaveLength(7);
    expect(state.audit[0].kind).toBe("fund");
    expect(getCommitted(state)).toBe(0);
    expect(getAvailable(state)).toBe(2400);
  });

  it("round-trips through storage and falls back safely on bad data", () => {
    const state = createDemoState(new Date("2026-12-22T00:00:00.000Z"));
    const memory = new Map<string, string>();
    const storage = {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => {
        memory.set(key, value);
      },
    };
    expect(saveState(state, storage)).toBe(true);
    expect(loadState(storage)).toEqual(state);

    memory.set(STORAGE_KEY, "{not json");
    const fallback = loadState(storage);
    expect(fallback.requests).toHaveLength(6);

    memory.set(STORAGE_KEY, JSON.stringify({ version: 1, fundTotal: "lots" }));
    expect(loadState(storage).requests).toHaveLength(6);
  });
});

describe("intake", () => {
  it("adds a scored pending request and an audit entry", () => {
    const state = addRequest(
      tinyState(500),
      newInput(),
      { category: "heating", confidence: 0.91 },
      new Date("2026-12-22T01:00:00.000Z"),
    );
    expect(state.requests).toHaveLength(1);
    const request = state.requests[0];
    expect(request.status).toBe("pending");
    expect(request.categorySource).toBe("model");
    expect(request.score.total).toBeGreaterThan(50);
    expect(state.audit.at(-1)?.kind).toBe("intake");
    expect(getCommitted(state)).toBe(0);
  });

  it("ignores empty stories and non-positive amounts", () => {
    const state = tinyState(500);
    expect(addRequest(state, newInput({ rawText: "  " }), { category: "heating", confidence: 0.9 })).toBe(state);
    expect(addRequest(state, newInput({ amountRequested: 0 }), { category: "heating", confidence: 0.9 })).toBe(state);
  });

  it("records a correction only when the reviewer overrides the model", () => {
    const state = tinyState(500);
    const input = newInput({ category: "housing", categorySource: "user" });
    const corrected = withModelCorrection(state, input, { category: "heating", confidence: 0.8 });
    expect(corrected.modelCorrections[input.rawText.toLowerCase()]).toBe("housing");

    const same = withModelCorrection(state, newInput(), { category: "heating", confidence: 0.8 });
    expect(same.modelCorrections).toEqual({});

    const first = recordCorrection(state, "  New   Phrase  ", "food");
    expect(first.modelCorrections).toEqual({ "new phrase": "food" });
    const next = addRequest(first, input, { category: "heating", confidence: 0.8 });
    expect(next.requests[0].categorySource).toBe("user");
  });
});

describe("manual decisions", () => {
  it("approves, partially approves and declines within the fund", () => {
    let state = addRequest(tinyState(100), newInput({ amountRequested: 80 }), { category: "heating", confidence: 0.9 });
    const firstId = state.requests[0].id;
    state = decideRequest(state, firstId, "approved", 80, "Verified the bill.");
    expect(state.requests[0]).toMatchObject({ status: "approved", amountAwarded: 80, decisionNote: "Verified the bill." });
    expect(getCommitted(state)).toBe(80);
    expect(getAvailable(state)).toBe(20);

    state = addRequest(state, newInput({ amountRequested: 50, category: "food", rawText: "No food at home." }), {
      category: "food",
      confidence: 0.9,
    });
    const secondId = state.requests[0].id;
    expect(getAvailableForRequest(state, secondId)).toBe(20);

    // Approving the full $50 would overdraw the pool, so the pure function refuses it.
    expect(decideRequest(state, secondId, "approved", 50)).toBe(state);
    expect(decideRequest(state, secondId, "partial", 20.01)).toBe(state);
    state = decideRequest(state, secondId, "partial", 20);
    expect(state.requests[0]).toMatchObject({ status: "partial", amountAwarded: 20 });
    expect(getAvailable(state)).toBe(0);

    // Changing the first decision releases its old award back into the pool.
    expect(getAvailableForRequest(state, firstId)).toBe(80);
    state = decideRequest(state, firstId, "declined", 0);
    expect(state.requests.find((item) => item.id === firstId)).toMatchObject({ status: "declined", amountAwarded: 0 });
    expect(getAvailable(state)).toBe(80);
    expect(state.audit.at(-1)?.kind).toBe("decline");
  });

  it("rejects partial decisions that are not actually partial", () => {
    const state = addRequest(tinyState(500), newInput({ amountRequested: 80 }), { category: "heating", confidence: 0.9 });
    const id = state.requests[0].id;
    expect(decideRequest(state, id, "partial", 0)).toBe(state);
    expect(decideRequest(state, id, "partial", -5)).toBe(state);
    expect(decideRequest(state, id, "partial", 80)).toBe(state);
    expect(decideRequest(state, "missing", "declined", 0)).toBe(state);
  });
});

describe("fund changes and plan commits", () => {
  it("never lets the fund fall below committed awards", () => {
    let state = addRequest(tinyState(100), newInput({ amountRequested: 60 }), { category: "heating", confidence: 0.9 });
    state = decideRequest(state, state.requests[0].id, "approved", 60);
    expect(setFundTotal(state, 50)).toBe(state);
    state = setFundTotal(state, 250);
    expect(state.fundTotal).toBe(250);
    expect(state.audit.at(-1)?.kind).toBe("fund");
    expect(setFundTotal(state, 250)).toBe(state);
  });

  it("commits the live demo plan, spends the fund exactly once and is idempotent", () => {
    const demo = createDemoState(new Date("2026-12-22T00:00:00.000Z"));
    const plan = buildAllocationPlan(getAvailable(demo), demo.requests);
    expect(plan.recommended).toBe(2400);
    expect(plan.rows).toHaveLength(6);

    const committed = commitPlan(demo, plan, new Date("2026-12-22T02:00:00.000Z"));
    expect(committed.requests.every((request) => request.status !== "pending")).toBe(true);
    expect(getCommitted(committed)).toBe(2400);
    expect(getAvailable(committed)).toBe(0);
    expect(committed.audit.at(-1)?.kind).toBe("plan");
    expect(committed.audit).toHaveLength(demo.audit.length + 7);

    const again = commitPlan(committed, plan);
    expect(again).toBe(committed);
  });

  it("does not let a stale plan overdraw the pool", () => {
    const state = addRequest(tinyState(100), newInput({ amountRequested: 80 }), { category: "heating", confidence: 0.9 });
    const plan = buildAllocationPlan(80, state.requests);
    const overdrawn = { ...plan, rows: plan.rows.map((row) => ({ ...row, recommended: 120 })) };
    expect(commitPlan(state, overdrawn)).toBe(state);
  });
});

describe("createEmptyState", () => {
  it("creates a clean slate and records an opening fund only when positive", () => {
    expect(createEmptyState(0).audit).toEqual([]);
    expect(createEmptyState(50).audit).toHaveLength(1);
  });
});
