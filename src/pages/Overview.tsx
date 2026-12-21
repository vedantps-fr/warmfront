import { useMemo } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Ear,
  Eye,
  HeartHandshake,
  ListChecks,
  Plus,
  Scale,
  ShieldCheck,
} from "lucide-react";
import type { AidRequest, AppState, AppTab } from "../types";
import { buildAllocationPlan } from "../lib/allocation";
import { CATEGORY_META, FLAG_META, URGENCY_META } from "../lib/catalog";
import { formatMoney, formatPercent, pluralize } from "../lib/format";
import { getAvailable, getCommitted } from "../lib/state";

interface OverviewProps {
  state: AppState;
  onNavigate: (tab: AppTab) => void;
}

function initials(alias: string): string {
  const parts = alias
    .replace(/[^a-zA-Z\s]/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "N";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function activeFlagLabels(request: AidRequest): string[] {
  return (Object.keys(FLAG_META) as Array<keyof typeof request.flags>)
    .filter((flag) => request.flags[flag])
    .map((flag) => FLAG_META[flag].label);
}

function Overview({ state, onNavigate }: OverviewProps) {
  const committed = getCommitted(state);
  const available = getAvailable(state);
  const pending = useMemo(
    () => state.requests.filter((request) => request.status === "pending"),
    [state.requests],
  );
  const helped = state.requests.filter(
    (request) => request.status === "approved" || request.status === "partial",
  ).length;
  const plan = useMemo(() => buildAllocationPlan(available, pending), [available, pending]);
  const byId = useMemo(
    () => new Map(state.requests.map((request) => [request.id, request])),
    [state.requests],
  );
  const nextUp = plan.rows
    .slice(0, 3)
    .map((row) => ({ row, request: byId.get(row.id) }))
    .filter((item): item is { row: (typeof plan.rows)[number]; request: AidRequest } => !!item.request);
  const committedShare = state.fundTotal > 0 ? Math.min(1, committed / state.fundTotal) : 0;
  const topVoices = [...pending]
    .sort((a, b) => b.score.total - a.score.total || a.createdAt.localeCompare(b.createdAt))
    .slice(0, 4);

  const fundLinkTab: AppTab = pending.length > 0 ? "allocate" : state.requests.length > 0 ? "ledger" : "intake";
  const fundLinkLabel =
    pending.length > 0
      ? "See the full allocation"
      : state.requests.length > 0
        ? "Open the ledger"
        : "Log the first request";

  return (
    <div className="page overview">
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero__copy">
          <p className="eyebrow">
            <span className="eyebrow__rule" aria-hidden="true" />
            Winter mutual aid, handled with care
          </p>
          <h1 id="hero-title">
            Warmth should not depend on <em>luck.</em>
          </h1>
          <p className="hero__lede">
            Warmfront helps a mutual-aid fund hear every request, make need visible, and divide a
            limited pool with a rule anyone can check.
          </p>
          <div className="hero__actions">
            <button type="button" className="button button--primary" onClick={() => onNavigate("intake")}>
              <Plus size={18} strokeWidth={2.4} aria-hidden="true" />
              Log a request
            </button>
            <button type="button" className="button button--ghost" onClick={() => onNavigate("queue")}>
              Review the queue
              {pending.length > 0 && <span className="button__count">{pending.length}</span>}
              <ArrowUpRight size={17} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </div>
          <ul className="trust-row" aria-label="How Warmfront protects neighbors">
            <li>
              <ShieldCheck size={17} strokeWidth={2} aria-hidden="true" />
              Stays on this device
            </li>
            <li>
              <Eye size={17} strokeWidth={2} aria-hidden="true" />
              Plain-language scoring
            </li>
            <li>
              <HeartHandshake size={17} strokeWidth={2} aria-hidden="true" />
              People decide
            </li>
          </ul>
        </div>

        <aside className="fund-card" aria-label="Current fund snapshot">
          <div className="fund-card__orb fund-card__orb--one" aria-hidden="true" />
          <div className="fund-card__orb fund-card__orb--two" aria-hidden="true" />
          <div className="fund-card__top">
            <span>This week&apos;s fund</span>
            <span className="fund-card__live">
              <span className="live-dot" aria-hidden="true" />
              Live snapshot
            </span>
          </div>
          <div className="fund-card__amount">{formatMoney(available)}</div>
          <p className="fund-card__caption">available to allocate</p>

          <div
            className="fund-meter"
            role="img"
            aria-label={`${formatPercent(committedShare)} of the fund is committed`}
          >
            <span className="fund-meter__fill" style={{ width: `${committedShare * 100}%` }} />
          </div>
          <div className="fund-card__legend">
            <span>
              Committed <strong>{formatMoney(committed)}</strong>
            </span>
            <span>
              Fund <strong>{formatMoney(state.fundTotal)}</strong>
            </span>
          </div>

          <div className="fund-card__next">
            <p className="fund-card__label">Next in line under the rule</p>
            {nextUp.length > 0 ? (
              <ol className="next-list">
                {nextUp.map(({ row, request }) => (
                  <li key={row.id} className="next-list__item">
                    <span className="next-list__rank">{String(row.rank).padStart(2, "0")}</span>
                    <span className="next-list__who">
                      <strong>{request.alias}</strong>
                      <small>{CATEGORY_META[request.category].label}</small>
                    </span>
                    <span className="next-list__amount">
                      <strong>{formatMoney(row.recommended)}</strong>
                      <small>of {formatMoney(row.requested)}</small>
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="fund-card__empty">
                {pending.length === 0
                  ? "No open requests. Every story in the queue has a decision."
                  : "No funds are available for a plan yet. Add to the fund in the ledger."}
              </p>
            )}
          </div>

          <button type="button" className="fund-card__link" onClick={() => onNavigate(fundLinkTab)}>
            {fundLinkLabel}
            <ArrowRight size={17} strokeWidth={2.2} aria-hidden="true" />
          </button>
        </aside>
      </section>

      <section className="stat-strip" aria-label="Fund at a glance">
        <div className="stat">
          <span className="stat__label">Requests heard</span>
          <strong className="stat__value">{state.requests.length}</strong>
          <span className="stat__note">
            {pending.length > 0 ? `${pluralize(pending.length, "story", "stories")} awaiting review` : "Queue is clear"}
          </span>
        </div>
        <div className="stat">
          <span className="stat__label">Neighbors helped</span>
          <strong className="stat__value">{helped}</strong>
          <span className="stat__note">with a recorded award</span>
        </div>
        <div className="stat">
          <span className="stat__label">Committed</span>
          <strong className="stat__value">{formatMoney(committed)}</strong>
          <span className="stat__note">{formatPercent(committedShare)} of the fund</span>
        </div>
        <div className="stat">
          <span className="stat__label">Still available</span>
          <strong className="stat__value">{formatMoney(available)}</strong>
          <span className="stat__note">for the next decisions</span>
        </div>
      </section>

      <section className="steps-section" aria-labelledby="steps-title">
        <div className="section-head">
          <div>
            <p className="eyebrow">
              <span className="eyebrow__rule" aria-hidden="true" />
              How it works
            </p>
            <h2 id="steps-title">Three moves. Nothing hidden.</h2>
          </div>
          <p className="section-head__lede">
            The model listens for a category. It does not decide who gets help. Every score and every
            dollar stays open to the people in the room.
          </p>
        </div>

        <div className="steps-grid">
          <article className="step-card">
            <div className="step-card__top">
              <span className="step-card__number">01</span>
              <span className="step-card__icon" aria-hidden="true">
                <Ear size={22} strokeWidth={1.9} />
              </span>
            </div>
            <h3>Listen first.</h3>
            <p>
              Capture a neighbor&apos;s own words. A small classifier suggests the kind of need right
              in the browser. A reviewer can correct it, and the model remembers the correction.
            </p>
            <button type="button" className="text-link" onClick={() => onNavigate("intake")}>
              Open intake
              <ArrowRight size={16} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </article>

          <article className="step-card step-card--tint">
            <div className="step-card__top">
              <span className="step-card__number">02</span>
              <span className="step-card__icon" aria-hidden="true">
                <ListChecks size={22} strokeWidth={1.9} />
              </span>
            </div>
            <h3>Make need visible.</h3>
            <p>
              Urgency, vulnerability and household size add up to a 0–100 priority score. Every
              request starts with the same 22-point baseline, and every point is shown in plain
              language.
            </p>
            <button type="button" className="text-link" onClick={() => onNavigate("queue")}>
              Review the queue
              <ArrowRight size={16} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </article>

          <article className="step-card step-card--dark">
            <div className="step-card__top">
              <span className="step-card__number">03</span>
              <span className="step-card__icon" aria-hidden="true">
                <Scale size={22} strokeWidth={1.9} />
              </span>
            </div>
            <h3>Divide with a rule.</h3>
            <p>
              Weighted water-filling gives each open request a share in proportion to its score, caps
              every award at the stated need, and recycles the surplus. Approve the plan once.
            </p>
            <button type="button" className="text-link text-link--light" onClick={() => onNavigate("allocate")}>
              Open allocation
              <ArrowRight size={16} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </article>
        </div>
      </section>

      <section className="voices-section" aria-labelledby="voices-title">
        <div className="section-head section-head--tight">
          <div>
            <p className="eyebrow">
              <span className="eyebrow__rule" aria-hidden="true" />
              In the queue
            </p>
            <h2 id="voices-title">
              {topVoices.length > 0 ? "Voices waiting for a decision." : "The queue is quiet."}
            </h2>
          </div>
          {topVoices.length > 0 && (
            <button type="button" className="button button--ghost button--small" onClick={() => onNavigate("queue")}>
              View all {pluralize(state.requests.length, "request")}
              <ArrowUpRight size={16} strokeWidth={2.2} aria-hidden="true" />
            </button>
          )}
        </div>

        {topVoices.length > 0 ? (
          <div className="voice-grid">
            {topVoices.map((request) => {
              const flags = activeFlagLabels(request);
              return (
                <button
                  key={request.id}
                  type="button"
                  className="voice-card"
                  onClick={() => onNavigate("queue")}
                  aria-label={`Open queue to review ${request.alias}`}
                >
                  <div className="voice-card__head">
                    <span className="avatar" aria-hidden="true">
                      {initials(request.alias)}
                    </span>
                    <span className="voice-card__who">
                      <strong>{request.alias}</strong>
                      <small>
                        {CATEGORY_META[request.category].label} · {URGENCY_META[request.urgency].detail}
                      </small>
                    </span>
                    <span className={`score-chip score-chip--${request.score.band.toLowerCase()}`}>
                      {request.score.total}
                    </span>
                  </div>
                  <p className="voice-card__story">“{request.rawText}”</p>
                  <div className="voice-card__foot">
                    <span className="voice-card__tags">
                      {flags.slice(0, 2).map((flag) => (
                        <span key={flag} className="mini-tag">
                          {flag}
                        </span>
                      ))}
                      {flags.length === 0 && <span className="mini-tag mini-tag--muted">No risk flags</span>}
                    </span>
                    <span className="voice-card__amount">
                      needs <strong>{formatMoney(request.amountRequested)}</strong>
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="empty-panel empty-panel--inline">
            <div>
              <h3>No open stories right now.</h3>
              <p>
                {state.requests.length === 0
                  ? "Start with the demo fund, or log a real request to see the full workflow."
                  : "Every request has a decision. Head to the ledger to see where the aid went."}
              </p>
            </div>
            <button
              type="button"
              className="button button--primary"
              onClick={() => onNavigate(state.requests.length === 0 ? "intake" : "ledger")}
            >
              {state.requests.length === 0 ? "Log a request" : "Open the ledger"}
              <ArrowRight size={17} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

export default Overview;
