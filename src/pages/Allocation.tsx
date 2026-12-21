import { useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Info,
  ReceiptText,
  Scale,
} from "lucide-react";
import type { AidRequest, AppState, AppTab } from "../types";
import type { AllocationPlan, AllocationRow } from "../lib/allocation";
import { buildAllocationPlan } from "../lib/allocation";
import { CATEGORY_META, URGENCY_META } from "../lib/catalog";
import { formatMoney, pluralize } from "../lib/format";
import { getAvailable } from "../lib/state";
import Modal from "../components/Modal";

interface AllocationProps {
  state: AppState;
  onCommitPlan: (plan: AllocationPlan) => void;
  onNavigate: (tab: AppTab) => void;
}

const OUTCOME_COPY: Record<AllocationRow["outcome"], { label: string; note: string }> = {
  full: { label: "Full need", note: "The request is covered in full." },
  partial: { label: "Partial", note: "The request receives part of the stated need." },
  none: { label: "Not funded", note: "No dollars remain for this request." },
};

function PlanConfirmDialog({
  plan,
  requestsById,
  onClose,
  onCommit,
}: {
  plan: AllocationPlan;
  requestsById: Map<string, AidRequest>;
  onClose: () => void;
  onCommit: () => void;
}) {
  const full = plan.rows.filter((row) => row.outcome === "full").length;
  const partial = plan.rows.filter((row) => row.outcome === "partial").length;
  const none = plan.rows.filter((row) => row.outcome === "none").length;
  const helped = full + partial;

  return (
    <Modal
      title="Commit this allocation?"
      eyebrow="Record decisions"
      size="sm"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="button button--ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="button button--primary" onClick={onCommit}>
            <Check size={17} strokeWidth={2.4} aria-hidden="true" />
            Commit plan
          </button>
        </>
      }
    >
      <p className="confirm-lede">
        This records <strong>{formatMoney(plan.recommended)}</strong> across{" "}
        <strong>{pluralize(helped, "neighbor")}</strong>.{" "}
        <strong>{formatMoney(plan.leftover)}</strong> will stay available for later requests.
      </p>

      <div className="confirm-grid">
        <div className="confirm-tile confirm-tile--full">
          <strong>{full}</strong>
          <span>full need</span>
        </div>
        <div className="confirm-tile confirm-tile--partial">
          <strong>{partial}</strong>
          <span>partial</span>
        </div>
        <div className="confirm-tile confirm-tile--none">
          <strong>{none}</strong>
          <span>not funded</span>
        </div>
      </div>

      <div className="confirm-list" aria-label="Decisions to be recorded">
        {plan.rows.map((row) => {
          const request = requestsById.get(row.id);
          if (!request) return null;
          return (
            <div key={row.id} className="confirm-list__row">
              <span className="confirm-list__name">
                <strong>{request.alias}</strong>
                <small>
                  {OUTCOME_COPY[row.outcome].label} · requested {formatMoney(row.requested)}
                </small>
              </span>
              <span className={`confirm-list__amount confirm-list__amount--${row.outcome}`}>
                {formatMoney(row.recommended)}
              </span>
            </div>
          );
        })}
      </div>

      <p className="modal-note">
        <Info size={15} strokeWidth={2} aria-hidden="true" />
        Every decision is added to the ledger. You can change any single award later from the queue.
      </p>
    </Modal>
  );
}

function Allocation({ state, onCommitPlan, onNavigate }: AllocationProps) {
  const pending = useMemo(
    () => state.requests.filter((request) => request.status === "pending"),
    [state.requests],
  );
  const requestsById = useMemo(
    () => new Map(state.requests.map((request) => [request.id, request])),
    [state.requests],
  );
  const available = getAvailable(state);
  const plan = useMemo(() => buildAllocationPlan(available, pending), [available, pending]);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const fullCount = plan.rows.filter((row) => row.outcome === "full").length;
  const partialCount = plan.rows.filter((row) => row.outcome === "partial").length;
  const noneCount = plan.rows.filter((row) => row.outcome === "none").length;
  const helpedCount = fullCount + partialCount;
  const canCommit = plan.rows.length > 0 && plan.recommended > 0;

  return (
    <div className="page page--allocate">
      <header className="page-head">
        <div>
          <p className="eyebrow">
            <span className="eyebrow__rule" aria-hidden="true" />
            Allocation
          </p>
          <h1>One pool. A rule anyone can see.</h1>
          <p className="page-head__lede">
            Warmfront turns the open queue into a recommended split using weighted water-filling:
            share in proportion to need, cap at the request, recycle the surplus. Nothing is final
            until a person approves it.
          </p>
        </div>
        <div className="page-head__actions">
          <button type="button" className="button button--ghost" onClick={() => onNavigate("ledger")}>
            <ReceiptText size={17} strokeWidth={2.1} aria-hidden="true" />
            Open ledger
          </button>
        </div>
      </header>

      {pending.length === 0 ? (
        <div className="empty-panel">
          <span className="empty-panel__icon" aria-hidden="true">
            {state.requests.length > 0 ? (
              <CheckCircle2 size={28} strokeWidth={1.8} />
            ) : (
              <Scale size={28} strokeWidth={1.8} />
            )}
          </span>
          <h2>{state.requests.length > 0 ? "Every open request has a decision." : "No requests to allocate yet."}</h2>
          <p>
            {state.requests.length > 0
              ? "The live plan appears here whenever new stories are waiting. You can revisit any award from the queue or read the full trail in the ledger."
              : "Once neighbors are in the queue, this page will show exactly how the fund would be shared before anything is recorded."}
          </p>
          <div className="empty-panel__actions">
            {state.requests.length > 0 ? (
              <button type="button" className="button button--primary" onClick={() => onNavigate("ledger")}>
                Read the ledger
                <ArrowRight size={17} strokeWidth={2.2} aria-hidden="true" />
              </button>
            ) : (
              <button type="button" className="button button--primary" onClick={() => onNavigate("intake")}>
                Log a request
                <ArrowRight size={17} strokeWidth={2.2} aria-hidden="true" />
              </button>
            )}
            <button type="button" className="button button--ghost" onClick={() => onNavigate("queue")}>
              Open the queue
            </button>
          </div>
        </div>
      ) : (
        <>
          <section className="plan-banner" aria-labelledby="plan-banner-title">
            <div className="plan-banner__rings" aria-hidden="true" />
            <div className="plan-banner__copy">
              <p className="eyebrow eyebrow--light">
                <span className="eyebrow__rule" aria-hidden="true" />
                Live plan · nothing recorded yet
              </p>
              <h2 id="plan-banner-title">
                {plan.recommended > 0
                  ? "A fair share for every open request, down to the last dollar."
                  : "No dollars are available for a plan yet."}
              </h2>
              <p>
                Each open request is weighted by its priority score. If a weighted share is more than
                the neighbor asked for, the award is capped at their need and the surplus goes back to
                the pool for the next request. This repeats until the pool or the open requests run
                out.
              </p>
              <div className="plan-banner__legend" aria-label="Plan summary">
                <span>
                  <i className="legend-dot legend-dot--full" aria-hidden="true" />
                  {fullCount} full
                </span>
                <span>
                  <i className="legend-dot legend-dot--partial" aria-hidden="true" />
                  {partialCount} partial
                </span>
                <span>
                  <i className="legend-dot legend-dot--none" aria-hidden="true" />
                  {noneCount} not funded
                </span>
              </div>
            </div>
            <div className="plan-banner__total">
              <span>Recommended by the rule</span>
              <strong>{formatMoney(plan.recommended)}</strong>
              <small>
                {helpedCount === 0
                  ? "No awards possible with the current pool."
                  : `${pluralize(helpedCount, "neighbor")} receive an award`}
              </small>
            </div>
          </section>

          <section className="plan-metrics" aria-label="Plan totals">
            <div className="metric">
              <span>Available to allocate</span>
              <strong>{formatMoney(plan.available)}</strong>
            </div>
            <div className="metric">
              <span>Requested by open queue</span>
              <strong>{formatMoney(plan.requested)}</strong>
            </div>
            <div className="metric">
              <span>Unmet need after plan</span>
              <strong>{formatMoney(Math.max(0, plan.requested - plan.recommended))}</strong>
            </div>
            <div className="metric metric--accent">
              <span>Left in the pool</span>
              <strong>{formatMoney(plan.leftover)}</strong>
            </div>
          </section>

          <section className="card plan-card" aria-labelledby="plan-list-title">
            <header className="plan-card__head">
              <div>
                <h2 id="plan-list-title">The recommended split</h2>
                <p>
                  Ordered by priority score. When scores tie, the older request goes first. Cents are
                  rounded by largest remainder.
                </p>
              </div>
              <span className="plan-card__badge">
                <Scale size={15} strokeWidth={2.2} aria-hidden="true" />
                {pluralize(plan.rows.length, "open request")}
              </span>
            </header>

            <div className="plan-table-head" aria-hidden="true">
              <span>Rank</span>
              <span>Neighbor &amp; need</span>
              <span>Score</span>
              <span>Recommended share</span>
              <span>Outcome</span>
            </div>

            <ol className="plan-list">
              {plan.rows.map((row) => {
                const request = requestsById.get(row.id);
                if (!request) return null;
                const width = row.requested > 0 ? Math.min(100, (row.recommended / row.requested) * 100) : 0;
                return (
                  <li key={row.id} className="plan-row" data-outcome={row.outcome}>
                    <span className="plan-row__rank">{String(row.rank).padStart(2, "0")}</span>
                    <div className="plan-row__who">
                      <strong>{request.alias}</strong>
                      <span>
                        {CATEGORY_META[request.category].short} · {URGENCY_META[request.urgency].short} ·{" "}
                        {pluralize(request.householdSize, "person", "people")}
                      </span>
                    </div>
                    <div className="plan-row__score">
                      <strong>{row.score}</strong>
                      <span>/100</span>
                    </div>
                    <div className="plan-row__share">
                      <div className="share-bar" aria-hidden="true">
                        <span className="share-bar__fill" style={{ width: `${width}%` }} />
                      </div>
                      <div className="share-copy">
                        <strong>{formatMoney(row.recommended)}</strong>
                        <span> of {formatMoney(row.requested)}</span>
                      </div>
                    </div>
                    <span className={`outcome-pill outcome-pill--${row.outcome}`}>
                      {OUTCOME_COPY[row.outcome].label}
                    </span>
                  </li>
                );
              })}
            </ol>

            <footer className="plan-card__foot">
              <p>
                <Info size={16} strokeWidth={2} aria-hidden="true" />
                Committing records one decision per open request in the ledger. Nothing is spent
                until you approve the plan.
              </p>
              <button
                type="button"
                className="button button--primary button--large"
                onClick={() => setConfirmOpen(true)}
                disabled={!canCommit}
                title={canCommit ? undefined : "Add funds to the pool before approving a plan."}
              >
                <Check size={18} strokeWidth={2.4} aria-hidden="true" />
                Approve this plan
              </button>
            </footer>
          </section>

          <section className="method-grid" aria-label="How the allocation rule works">
            <article className="method-card">
              <span className="method-card__number">1</span>
              <div>
                <h3>Sort by need</h3>
                <p>Higher priority score goes first. If two scores match, the older request leads.</p>
              </div>
            </article>
            <article className="method-card">
              <span className="method-card__number">2</span>
              <div>
                <h3>Share in proportion</h3>
                <p>Each open request is weighted by its score, so a score of 80 has twice the weight of 40.</p>
              </div>
            </article>
            <article className="method-card">
              <span className="method-card__number">3</span>
              <div>
                <h3>Cap and recycle</h3>
                <p>No award exceeds the stated need. Surplus goes back to the pool until no request or dollar is left.</p>
              </div>
            </article>
          </section>
        </>
      )}

      {confirmOpen && (
        <PlanConfirmDialog
          plan={plan}
          requestsById={requestsById}
          onClose={() => setConfirmOpen(false)}
          onCommit={() => {
            onCommitPlan(plan);
            setConfirmOpen(false);
          }}
        />
      )}
    </div>
  );
}

export default Allocation;
