import { describe, expect, it } from "vitest";
import { buildAllocationPlan, type AllocationInput } from "./allocation";

function request(id: string, amount: number, score: number, minute = 0): AllocationInput {
  return {
    id,
    amountRequested: amount,
    score,
    createdAt: `2026-01-01T00:${String(minute).padStart(2, "0")}:00.000Z`,
  };
}

describe("buildAllocationPlan", () => {
  it("returns an empty plan when there are no requests", () => {
    const plan = buildAllocationPlan(500, []);
    expect(plan.rows).toEqual([]);
    expect(plan.available).toBe(500);
    expect(plan.recommended).toBe(0);
    expect(plan.leftover).toBe(500);
  });

  it("fully funds every request when the fund covers all needs", () => {
    const plan = buildAllocationPlan(500, [request("a", 120, 90), request("b", 80, 60)]);
    expect(plan.rows.map((row) => row.recommended)).toEqual([120, 80]);
    expect(plan.rows.every((row) => row.outcome === "full")).toBe(true);
    expect(plan.recommended).toBe(200);
    expect(plan.leftover).toBe(300);
  });

  it("caps a high-priority request at its need and recycles the surplus", () => {
    const plan = buildAllocationPlan(100, [request("a", 60, 90), request("b", 100, 50)]);
    expect(plan.rows[0]).toMatchObject({ id: "a", recommended: 60, outcome: "full" });
    expect(plan.rows[1]).toMatchObject({ id: "b", recommended: 40, outcome: "partial" });
    expect(plan.recommended).toBe(100);
    expect(plan.leftover).toBe(0);
  });

  it("never spends more than the available fund", () => {
    const plan = buildAllocationPlan(2_400, [
      request("a", 960, 79, 0),
      request("b", 260, 69, 1),
      request("c", 210, 68, 2),
      request("d", 320, 59, 3),
      request("e", 1150, 55, 4),
      request("f", 140, 48, 5),
    ]);
    expect(plan.recommended).toBe(2400);
    expect(plan.leftover).toBe(0);
    expect(plan.rows.every((row) => row.recommended <= row.requested)).toBe(true);
    expect(plan.rows.every((row) => row.recommended > 0)).toBe(true);
    expect(plan.rows.find((row) => row.id === "e")).toMatchObject({ outcome: "partial" });
    expect(plan.rows.find((row) => row.id === "a")).toMatchObject({ outcome: "partial" });
    expect(plan.rows.find((row) => row.id === "b")).toMatchObject({ outcome: "full" });
  });

  it("splits indivisible cents deterministically by largest remainder", () => {
    const plan = buildAllocationPlan(100, [
      request("a", 100, 50, 0),
      request("b", 100, 50, 1),
      request("c", 100, 50, 2),
    ]);
    expect(plan.rows.map((row) => row.recommended)).toEqual([33.34, 33.33, 33.33]);
    expect(plan.recommended).toBe(100);
    expect(plan.leftover).toBe(0);
  });

  it("orders by score and then oldest first, and reports nothing when the fund is empty", () => {
    const plan = buildAllocationPlan(0, [request("young", 50, 90, 5), request("old", 50, 50, 1)]);
    expect(plan.rows.map((row) => row.id)).toEqual(["young", "old"]);
    expect(plan.rows.every((row) => row.outcome === "none")).toBe(true);
    expect(plan.recommended).toBe(0);
    expect(plan.leftover).toBe(0);
  });

  it("ignores non-positive needs and rounds fractional cents", () => {
    const plan = buildAllocationPlan(10, [request("a", 0, 99), request("b", -5, 99), request("c", 12.345, 80)]);
    expect(plan.rows.map((row) => row.id)).toEqual(["c"]);
    expect(plan.recommended).toBe(10);
    expect(plan.leftover).toBe(0);
  });
});
