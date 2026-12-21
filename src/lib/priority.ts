import type {
  PriorityScore,
  ScoreBand,
  ScorePart,
  Urgency,
  VulnerabilityFlags,
} from "../types";
import { FLAG_META, URGENCY_META } from "./catalog";

export const MAX_SCORE = 100;
export const BASELINE_POINTS = 22;

export const URGENCY_POINTS: Record<Urgency, number> = {
  today: 30,
  week: 18,
  month: 8,
};

export const MAX_VULNERABILITY_POINTS = 28;
export const MAX_HOUSEHOLD_POINTS = 12;
export const MAX_DETAIL_POINTS = 8;

export interface ScoreInput {
  urgency: Urgency;
  householdSize: number;
  flags: VulnerabilityFlags;
  rawText: string;
}

export function scoreRequest(input: ScoreInput): PriorityScore {
  const parts: ScorePart[] = [];

  parts.push({
    label: "Equal baseline",
    points: BASELINE_POINTS,
    detail: "Every request starts with the same weight.",
  });

  parts.push({
    label: "Urgency",
    points: URGENCY_POINTS[input.urgency],
    detail: URGENCY_META[input.urgency].detail,
  });

  const activeFlags = (Object.keys(FLAG_META) as Array<keyof VulnerabilityFlags>).filter(
    (flag) => input.flags[flag],
  );
  const vulnerabilityTotal = Math.min(
    MAX_VULNERABILITY_POINTS,
    activeFlags.reduce((total, flag) => total + FLAG_META[flag].points, 0),
  );
  parts.push({
    label: "Vulnerability",
    points: vulnerabilityTotal,
    detail:
      activeFlags.length > 0
        ? activeFlags.map((flag) => FLAG_META[flag].label).join(" · ")
        : "No elevated risk flags selected.",
  });

  const householdPoints = Math.min(
    MAX_HOUSEHOLD_POINTS,
    Math.max(0, Math.floor(input.householdSize) - 1) * 2,
  );
  parts.push({
    label: "Household size",
    points: householdPoints,
    detail: `${Math.max(1, Math.floor(input.householdSize))} ${
      Math.max(1, Math.floor(input.householdSize)) === 1 ? "person" : "people"
    } in the household.`,
  });

  const textLength = input.rawText.trim().length;
  const detailPoints = textLength >= 120 ? 8 : textLength >= 40 ? 4 : 0;
  parts.push({
    label: "Request detail",
    points: detailPoints,
    detail:
      detailPoints === 8
        ? "A detailed story gives the reviewer more context."
        : detailPoints === 4
          ? "A short story gives the reviewer some context."
          : "Very little context was shared.",
  });

  const total = Math.min(
    MAX_SCORE,
    parts.reduce((sum, part) => sum + part.points, 0),
  );

  return { total, band: bandForScore(total), parts };
}

export function bandForScore(total: number): ScoreBand {
  if (total >= 80) return "Critical";
  if (total >= 65) return "High";
  if (total >= 50) return "Medium";
  return "Steady";
}
