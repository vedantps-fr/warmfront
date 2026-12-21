import type { AidCategory, PriorityScore, RequestStatus } from "../types";
import { CATEGORIES } from "../types";
import { formatPercent } from "../lib/format";
import { BAND_META } from "../lib/catalog";

const RADIUS = 32;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function ScoreDial({
  score,
  size = "md",
}: {
  score: PriorityScore;
  size?: "sm" | "md" | "lg";
}) {
  const clamped = Math.max(0, Math.min(100, score.total));
  return (
    <div
      className={`score-dial score-dial--${size}`}
      data-band={score.band.toLowerCase()}
      role="img"
      aria-label={`Priority score ${score.total} out of 100, ${score.band} band`}
    >
      <svg viewBox="0 0 80 80" aria-hidden="true">
        <circle className="score-dial__track" cx="40" cy="40" r={RADIUS} />
        <circle
          className="score-dial__value"
          cx="40"
          cy="40"
          r={RADIUS}
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - clamped / 100)}
          transform="rotate(-90 40 40)"
        />
      </svg>
      <div className="score-dial__center">
        <strong>{score.total}</strong>
        <span>/100</span>
      </div>
    </div>
  );
}

export function BandLabel({ score }: { score: PriorityScore }) {
  return (
    <span className={`band-label band-label--${score.band.toLowerCase()}`}>
      <span className="band-label__dot" aria-hidden="true" />
      {BAND_META[score.band].label} priority
    </span>
  );
}

export function ScoreBreakdown({ score, dense = false }: { score: PriorityScore; dense?: boolean }) {
  return (
    <ul className={`score-breakdown${dense ? " score-breakdown--dense" : ""}`}>
      {score.parts.map((part) => (
        <li key={part.label} className="score-breakdown__row">
          <span className="score-breakdown__mark" aria-hidden="true" />
          <span className="score-breakdown__copy">
            <strong>{part.label}</strong>
            {!dense && <small>{part.detail}</small>}
          </span>
          <span className="score-breakdown__points">+{part.points}</span>
        </li>
      ))}
    </ul>
  );
}

export function ModelBars({
  scores,
  predicted,
  limit = 4,
}: {
  scores: Record<AidCategory, number>;
  predicted: AidCategory;
  limit?: number;
}) {
  const ranked = CATEGORIES.map((category) => ({ category, probability: scores[category] }))
    .sort((a, b) => b.probability - a.probability)
    .slice(0, limit);
  const top = Math.max(...ranked.map((item) => item.probability), 0.001);

  return (
    <div className="model-bars" aria-hidden="true">
      {ranked.map((item) => (
        <div
          key={item.category}
          className={`model-bars__row${item.category === predicted ? " is-top" : ""}`}
        >
          <span className="model-bars__label">{CATEGORY_LABELS[item.category]}</span>
          <span className="model-bars__track">
            <span
              className="model-bars__fill"
              style={{ width: `${Math.max(4, (item.probability / top) * 100)}%` }}
            />
          </span>
          <span className="model-bars__value">{formatPercent(item.probability)}</span>
        </div>
      ))}
    </div>
  );
}

export const CATEGORY_LABELS: Record<AidCategory, string> = {
  heating: "Heating",
  food: "Food",
  medicine: "Medicine",
  housing: "Housing",
  clothing: "Winter clothing",
  transport: "Transport",
  other: "Other essentials",
};

export function StatusPill({ status }: { status: RequestStatus }) {
  const label =
    status === "pending"
      ? "Awaiting review"
      : status === "approved"
        ? "Approved in full"
        : status === "partial"
          ? "Partial award"
          : "Declined";
  return (
    <span className={`status-pill status-pill--${status}`}>
      <span className="status-pill__dot" aria-hidden="true" />
      {label}
    </span>
  );
}
