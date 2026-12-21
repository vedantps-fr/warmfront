import { useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleDollarSign,
  Cpu,
  Inbox,
  MinusCircle,
  PencilLine,
  Plus,
  Scale,
  XCircle,
} from "lucide-react";
import type { AidRequest, AppState, AppTab, RequestStatus } from "../types";
import { CATEGORY_META, FLAG_META, URGENCY_META } from "../lib/catalog";
import { formatDateTime, formatMoney, formatPercent, pluralize } from "../lib/format";
import { getAvailableForRequest } from "../lib/state";
import type { DecisionStatus } from "../lib/state";
import Modal from "../components/Modal";
import { BandLabel, CATEGORY_LABELS, ScoreBreakdown, ScoreDial, StatusPill } from "../components/Score";

type Filter = "all" | "pending" | "decided";
type Sort = "priority" | "newest";

interface QueueProps {
  state: AppState;
  onDecide: (id: string, status: DecisionStatus, amount: number, note: string) => boolean;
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

function activeFlags(request: AidRequest): Array<keyof typeof request.flags> {
  return (Object.keys(FLAG_META) as Array<keyof typeof request.flags>).filter(
    (flag) => request.flags[flag],
  );
}

function DecisionDialog({
  request,
  state,
  onClose,
  onDecide,
}: {
  request: AidRequest;
  state: AppState;
  onClose: () => void;
  onDecide: QueueProps["onDecide"];
}) {
  const available = getAvailableForRequest(state, request.id);
  const requested = request.amountRequested;
  const maxPartial = Math.max(
    0,
    Math.floor(Math.min(requested - 0.01, available) * 100 + 1e-6) / 100,
  );
  const canApprove = requested <= available + 0.004;
  const canPartial = maxPartial >= 0.01;

  const initialChoice: DecisionStatus =
    request.status !== "pending"
      ? request.status
      : canApprove
        ? "approved"
        : canPartial
          ? "partial"
          : "declined";

  const [choice, setChoice] = useState<DecisionStatus>(initialChoice);
  const [partialAmount, setPartialAmount] = useState(() =>
    request.status === "partial"
      ? String(request.amountAwarded ?? "")
      : initialChoice === "partial"
        ? String(maxPartial)
        : "",
  );
  const [note, setNote] = useState(request.decisionNote ?? "");
  const [error, setError] = useState("");

  const choose = (next: DecisionStatus) => {
    setChoice(next);
    setError("");
    if (next === "partial" && !partialAmount && maxPartial >= 0.01) {
      setPartialAmount(String(maxPartial));
    }
  };

  const save = () => {
    let award = requested;
    if (choice === "declined") {
      award = 0;
    } else if (choice === "partial") {
      award = Math.round(Number(partialAmount) * 100) / 100;
      if (!partialAmount.trim() || !Number.isFinite(award) || award <= 0) {
        setError("Enter a partial amount greater than $0.");
        return;
      }
      if (award >= requested - 0.004) {
        setError(
          `A partial award must be less than the full request (${formatMoney(requested)}). Choose “Approve in full” instead.`,
        );
        return;
      }
      if (award > available + 0.004) {
        setError(
          `Only ${formatMoney(available)} is available for this request. Lower the partial amount or free up funds.`,
        );
        return;
      }
    } else if (requested > available + 0.004) {
      setError(
        `The full request is ${formatMoney(requested)}, but only ${formatMoney(available)} is available for it. Choose a partial award or decline.`,
      );
      return;
    }

    const ok = onDecide(request.id, choice, award, note);
    if (!ok) {
      setError("That decision could not be saved. Check the amount and the available fund.");
      return;
    }
    onClose();
  };

  return (
    <Modal
      title={`Decide on ${request.alias}`}
      eyebrow="Human review"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="button button--ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="button button--primary" onClick={save}>
            <Check size={17} strokeWidth={2.4} aria-hidden="true" />
            Save decision
          </button>
        </>
      }
    >
      <div className="decision-brief">
        <p className="decision-brief__story">“{request.rawText}”</p>
        <dl className="decision-brief__facts">
          <div>
            <dt>Requested</dt>
            <dd>{formatMoney(requested)}</dd>
          </div>
          <div>
            <dt>Available for this request</dt>
            <dd>{formatMoney(available)}</dd>
          </div>
          <div>
            <dt>Priority</dt>
            <dd>
              {request.score.total}/100 · {request.score.band}
            </dd>
          </div>
        </dl>
      </div>

      <fieldset className="decision-fieldset">
        <legend>What is your decision?</legend>
        <div className="decision-options">
          <button
            type="button"
            className={`decision-option${choice === "approved" ? " is-selected" : ""}`}
            onClick={() => choose("approved")}
            disabled={!canApprove}
            aria-pressed={choice === "approved"}
            data-autofocus={initialChoice === "approved" ? "true" : undefined}
          >
            <span className="decision-option__icon" aria-hidden="true">
              <CheckCircle2 size={20} strokeWidth={2} />
            </span>
            <span className="decision-option__copy">
              <strong>Approve in full</strong>
              <small>
                {canApprove
                  ? `Award the full ${formatMoney(requested)}.`
                  : `Needs ${formatMoney(requested)}; only ${formatMoney(available)} is available.`}
              </small>
            </span>
            <span className="decision-option__amount">{formatMoney(requested)}</span>
          </button>

          <button
            type="button"
            className={`decision-option${choice === "partial" ? " is-selected" : ""}`}
            onClick={() => choose("partial")}
            disabled={!canPartial}
            aria-pressed={choice === "partial"}
            data-autofocus={initialChoice === "partial" ? "true" : undefined}
          >
            <span className="decision-option__icon" aria-hidden="true">
              <CircleDollarSign size={20} strokeWidth={2} />
            </span>
            <span className="decision-option__copy">
              <strong>Partial award</strong>
              <small>
                {canPartial
                  ? `Award part of the need now. Up to ${formatMoney(maxPartial)} fits the fund.`
                  : "No partial amount fits the available fund."}
              </small>
            </span>
          </button>

          <button
            type="button"
            className={`decision-option${choice === "declined" ? " is-selected" : ""}`}
            onClick={() => choose("declined")}
            aria-pressed={choice === "declined"}
            data-autofocus={initialChoice === "declined" ? "true" : undefined}
          >
            <span className="decision-option__icon" aria-hidden="true">
              <XCircle size={20} strokeWidth={2} />
            </span>
            <span className="decision-option__copy">
              <strong>Decline</strong>
              <small>Record $0 for this request. The story stays in the ledger.</small>
            </span>
            <span className="decision-option__amount">$0</span>
          </button>
        </div>
      </fieldset>

      {choice === "partial" && (
        <div className="partial-entry">
          <label htmlFor="partial-amount">Partial amount</label>
          <div className={`money-input${error ? " has-error" : ""}`}>
            <span aria-hidden="true">$</span>
            <input
              id="partial-amount"
              type="number"
              inputMode="decimal"
              min="0.01"
              max={maxPartial}
              step="0.01"
              value={partialAmount}
              onChange={(event) => {
                setPartialAmount(event.target.value);
                setError("");
              }}
              autoComplete="off"
            />
          </div>
          <p className="field-hint">
            Enter an amount from $0.01 up to {formatMoney(maxPartial)}. The remaining need stays
            unfunded.
          </p>
        </div>
      )}

      <div className="field decision-note">
        <label htmlFor="decision-note">Reviewer note (optional)</label>
        <textarea
          id="decision-note"
          rows={2}
          maxLength={240}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="e.g. Verified the utility notice by phone."
        />
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </Modal>
  );
}

function Queue({ state, onDecide, onNavigate }: QueueProps) {
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("priority");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const pending = state.requests.filter((request) => request.status === "pending").length;
    return { all: state.requests.length, pending, decided: state.requests.length - pending };
  }, [state.requests]);

  const visible = useMemo(() => {
    const filtered = state.requests.filter((request) => {
      if (filter === "pending") return request.status === "pending";
      if (filter === "decided") return request.status !== "pending";
      return true;
    });
    return [...filtered].sort((a, b) => {
      if (sort === "newest") return b.createdAt.localeCompare(a.createdAt);
      if (filter === "all") {
        const aPending = a.status === "pending" ? 0 : 1;
        const bPending = b.status === "pending" ? 0 : 1;
        if (aPending !== bPending) return aPending - bPending;
      }
      if (b.score.total !== a.score.total) return b.score.total - a.score.total;
      return a.createdAt.localeCompare(b.createdAt);
    });
  }, [filter, sort, state.requests]);

  const openRequest = openId ? state.requests.find((request) => request.id === openId) ?? null : null;

  return (
    <div className="page page--queue">
      <header className="page-head">
        <div>
          <p className="eyebrow">
            <span className="eyebrow__rule" aria-hidden="true" />
            Review queue
          </p>
          <h1>Read each story. Then decide.</h1>
          <p className="page-head__lede">
            The score puts the heaviest needs first, but it never signs off on its own. Open a
            request to approve it in full, award part of it, or decline it with a note.
          </p>
        </div>
        <div className="page-head__actions">
          <button type="button" className="button button--primary" onClick={() => onNavigate("intake")}>
            <Plus size={18} strokeWidth={2.4} aria-hidden="true" />
            Log a request
          </button>
        </div>
      </header>

      {state.requests.length === 0 ? (
        <div className="empty-panel">
          <span className="empty-panel__icon" aria-hidden="true">
            <Inbox size={28} strokeWidth={1.8} />
          </span>
          <h2>The queue is quiet.</h2>
          <p>
            No one has shared a story yet. Log the first request to see the model, the priority score
            and the allocation rule in action.
          </p>
          <button type="button" className="button button--primary" onClick={() => onNavigate("intake")}>
            Log the first request
            <ArrowRight size={17} strokeWidth={2.2} aria-hidden="true" />
          </button>
        </div>
      ) : (
        <>
          <div className="queue-toolbar">
            <div className="filter-tabs" role="group" aria-label="Filter requests">
              {(
                [
                  { id: "all", label: "All", count: counts.all },
                  { id: "pending", label: "Awaiting review", count: counts.pending },
                  { id: "decided", label: "Decided", count: counts.decided },
                ] as Array<{ id: Filter; label: string; count: number }>
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`filter-tab${filter === item.id ? " is-active" : ""}`}
                  onClick={() => setFilter(item.id)}
                  aria-pressed={filter === item.id}
                >
                  {item.label}
                  <span>{item.count}</span>
                </button>
              ))}
            </div>
            <div className="sort-control">
              <span className="sort-control__label">Sort</span>
              <div className="segmented segmented--small" role="group" aria-label="Sort requests">
                <button
                  type="button"
                  className={`segmented__item${sort === "priority" ? " is-active" : ""}`}
                  onClick={() => setSort("priority")}
                  aria-pressed={sort === "priority"}
                >
                  Priority
                </button>
                <button
                  type="button"
                  className={`segmented__item${sort === "newest" ? " is-active" : ""}`}
                  onClick={() => setSort("newest")}
                  aria-pressed={sort === "newest"}
                >
                  Newest
                </button>
              </div>
            </div>
          </div>

          {visible.length === 0 ? (
            <div className="empty-panel empty-panel--compact">
              <h2>Nothing in this view.</h2>
              <p>
                {filter === "pending"
                  ? "Every request has a decision. Switch to “Decided” to revisit one."
                  : "No decided requests yet. Open the pending queue to make the first decision."}
              </p>
              <button type="button" className="button button--ghost" onClick={() => setFilter("all")}>
                Show all requests
              </button>
            </div>
          ) : (
            <div className="request-list">
              {visible.map((request) => {
                const flags = activeFlags(request);
                const expanded = expandedId === request.id;
                const decided = request.status !== "pending";
                const mathId = `math-${request.id}`;
                return (
                  <article key={request.id} className="request-card" data-status={request.status}>
                    <div className="request-card__main">
                      <header className="request-card__head">
                        <div className="request-card__who">
                          <span className="avatar avatar--large" aria-hidden="true">
                            {initials(request.alias)}
                          </span>
                          <div>
                            <h2>{request.alias}</h2>
                            <p>
                              {CATEGORY_META[request.category].label} · {pluralize(request.householdSize, "person", "people")} · Received {formatDateTime(request.createdAt)}
                            </p>
                          </div>
                        </div>
                        <div className="request-card__ask">
                          <span>Requested</span>
                          <strong>{formatMoney(request.amountRequested)}</strong>
                        </div>
                      </header>

                      <p className="request-card__story">“{request.rawText}”</p>

                      <div className="request-card__meta">
                        <StatusPill status={request.status} />
                        <span className="meta-tag meta-tag--urgency">{URGENCY_META[request.urgency].label}</span>
                        {flags.map((flag) => (
                          <span key={flag} className="meta-tag">
                            {FLAG_META[flag].label}
                          </span>
                        ))}
                        {flags.length === 0 && <span className="meta-tag meta-tag--muted">No risk flags</span>}
                      </div>

                      <p className="request-card__model">
                        <Cpu size={14} strokeWidth={2} aria-hidden="true" />
                        {request.categorySource === "model" ? (
                          <>
                            On-device model suggested{" "}
                            <strong>{CATEGORY_LABELS[request.modelCategory]}</strong> at{" "}
                            {formatPercent(request.categoryConfidence)} · accepted by reviewer
                          </>
                        ) : (
                          <>
                            Reviewer corrected the model from{" "}
                            <strong>{CATEGORY_LABELS[request.modelCategory]}</strong> (
                            {formatPercent(request.categoryConfidence)}) to{" "}
                            <strong>{CATEGORY_LABELS[request.category]}</strong>
                          </>
                        )}
                      </p>

                      {decided && (
                        <div className={`decision-strip decision-strip--${request.status}`}>
                          {request.status === "approved" ? (
                            <CheckCircle2 size={18} strokeWidth={2.1} aria-hidden="true" />
                          ) : request.status === "partial" ? (
                            <MinusCircle size={18} strokeWidth={2.1} aria-hidden="true" />
                          ) : (
                            <XCircle size={18} strokeWidth={2.1} aria-hidden="true" />
                          )}
                          <div>
                            <strong>
                              {request.status === "approved"
                                ? `Approved in full · ${formatMoney(request.amountAwarded ?? 0)} awarded`
                                : request.status === "partial"
                                  ? `Partial award · ${formatMoney(request.amountAwarded ?? 0)} of ${formatMoney(request.amountRequested)} awarded`
                                  : "Declined · $0 awarded"}
                            </strong>
                            {request.decisionNote && <small>Reviewer note: {request.decisionNote}</small>}
                          </div>
                        </div>
                      )}

                      <div className="request-card__actions">
                        <button
                          type="button"
                          className={`button ${decided ? "button--ghost" : "button--primary"} button--small`}
                          onClick={() => setOpenId(request.id)}
                        >
                          {decided ? (
                            <PencilLine size={15} strokeWidth={2.2} aria-hidden="true" />
                          ) : (
                            <Scale size={15} strokeWidth={2.2} aria-hidden="true" />
                          )}
                          {decided ? "Change decision" : "Decide"}
                        </button>
                        <button
                          type="button"
                          className="text-link text-link--quiet"
                          onClick={() => setExpandedId(expanded ? null : request.id)}
                          aria-expanded={expanded}
                          aria-controls={mathId}
                        >
                          <ChevronDown
                            size={16}
                            strokeWidth={2.2}
                            aria-hidden="true"
                            className={expanded ? "chevron is-open" : "chevron"}
                          />
                          {expanded ? "Hide the math" : "See the math"}
                        </button>
                      </div>

                      {expanded && (
                        <div className="request-card__math" id={mathId}>
                          <div className="math-head">
                            <h3>Why this request scores {request.score.total}</h3>
                            <p>
                              Baseline + urgency + vulnerability + household size + detail ={" "}
                              {request.score.total}/100.
                            </p>
                          </div>
                          <ScoreBreakdown score={request.score} />
                        </div>
                      )}
                    </div>

                    <aside className="request-card__side" aria-label={`Priority score for ${request.alias}`}>
                      <ScoreDial score={request.score} size="md" />
                      <BandLabel score={request.score} />
                      <p className="request-card__side-note">Priority score</p>
                    </aside>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {openRequest && (
        <DecisionDialog
          key={`${openRequest.id}-${openRequest.status}-${openRequest.amountAwarded ?? "pending"}`}
          request={openRequest}
          state={state}
          onClose={() => setOpenId(null)}
          onDecide={onDecide}
        />
      )}
    </div>
  );
}

export default Queue;
