import { describe, expect, it } from "vitest";
import { classifyNeed, tokenize } from "./classifier";

describe("on-device need classifier", () => {
  it("recognizes heating, medicine, food and transport language", () => {
    expect(classifyNeed("The furnace broke and there is no heat in the house.").category).toBe("heating");
    expect(classifyNeed("I ran out of my insulin and the pharmacy will not refill it.").category).toBe("medicine");
    expect(classifyNeed("There is no food at home and we need groceries and baby formula.").category).toBe("food");
    expect(classifyNeed("I cannot afford a bus pass for my new job.").category).toBe("transport");
  });

  it("learns from a reviewer correction without throwing away the seed examples", () => {
    const base = classifyNeed("I cannot afford a bus pass for my new job.");
    expect(base.category).toBe("transport");
    const corrected = classifyNeed("I cannot afford a bus pass for my new job.", {
      "i cannot afford a bus pass": "other",
    });
    expect(corrected.category).toBe("other");
    const unrelated = classifyNeed("The furnace broke and there is no heat.", {
      "i cannot afford a bus pass": "other",
    });
    expect(unrelated.category).toBe("heating");
  });

  it("returns an honest uniform guess when no word is known", () => {
    const result = classifyNeed("zxqv plmokn qwerty");
    expect(result.category).toBe("other");
    expect(result.confidence).toBeCloseTo(1 / 7, 6);
    expect(Object.values(result.scores).every((score) => Math.abs(score - 1 / 7) < 1e-9)).toBe(true);
  });

  it("handles empty input, punctuation, digits and stopwords", () => {
    expect(tokenize("I need 2 heaters, please!")).toEqual(["heater", "please"]);
    const result = classifyNeed("12345 !!!");
    expect(result.category).toBe("other");
    expect(result.confidence).toBeCloseTo(1 / 7, 6);
  });

  it("produces normalized probabilities that sum to one", () => {
    const result = classifyNeed("The winter coat and boots are not enough for the children.");
    const sum = Object.values(result.scores).reduce((total, score) => total + score, 0);
    expect(sum).toBeCloseTo(1, 6);
    expect(result.category).toBe("clothing");
    expect(result.confidence).toBeGreaterThan(0.5);
  });
});
