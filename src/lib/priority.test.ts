import { describe, expect, it } from "vitest";
import { bandForScore, MAX_SCORE, scoreRequest } from "./priority";
import type { VulnerabilityFlags } from "../types";

const noFlags: VulnerabilityFlags = {
  noHeat: false,
  children: false,
  olderAdult: false,
  disability: false,
  medical: false,
};

describe("scoreRequest", () => {
  it("can reach exactly 100 at the ceiling", () => {
    const score = scoreRequest({
      urgency: "today",
      householdSize: 20,
      flags: { noHeat: true, children: true, olderAdult: true, disability: true, medical: true },
      rawText: "x".repeat(120),
    });
    expect(score.total).toBe(MAX_SCORE);
    expect(score.band).toBe("Critical");
    expect(score.parts.find((part) => part.label === "Vulnerability")?.points).toBe(28);
    expect(score.parts.find((part) => part.label === "Household size")?.points).toBe(12);
  });

  it("starts every request with the same baseline and adds urgency, flags, size and detail", () => {
    const score = scoreRequest({
      urgency: "month",
      householdSize: 1,
      flags: noFlags,
      rawText: "short",
    });
    expect(score.total).toBe(30);
    expect(score.band).toBe("Steady");
    expect(score.parts[0]).toMatchObject({ label: "Equal baseline", points: 22 });
  });

  it("is transparent: every part adds up to the total", () => {
    const score = scoreRequest({
      urgency: "today",
      householdSize: 3,
      flags: { ...noFlags, noHeat: true, children: true },
      rawText: "The furnace stopped on the first freezing night and my children are sleeping in coats. ".repeat(2),
    });
    const sum = score.parts.reduce((total, part) => total + part.points, 0);
    expect(score.total).toBe(sum);
    expect(score.total).toBe(79);
  });
});

describe("bandForScore", () => {
  it("maps thresholds to labels", () => {
    expect(bandForScore(80)).toBe("Critical");
    expect(bandForScore(79.99)).toBe("High");
    expect(bandForScore(65)).toBe("High");
    expect(bandForScore(50)).toBe("Medium");
    expect(bandForScore(49.99)).toBe("Steady");
  });
});
