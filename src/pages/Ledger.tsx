import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  Download,
  FlaskConical,
  HandCoins,
  Info,
  MessageSquarePlus,
  MinusCircle,
  ReceiptText,
  RotateCcw,
  Save,
  Scale,
  Trash2,
  Wallet,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import type { AidCategory, AppState, AuditKind } from "../types";
import { CATEGORY_META } from "../lib/catalog";
import { formatDateTime, formatMoney, formatPercent, pluralize } from "../lib/format";
import { getAvailable, getCommitted } from "../lib/state";
import Modal from "../components/Modal";

interface LedgerProps {
  state: AppState;
  onSetFund: (total: number) => boolean;
  onLoadDemo: () => void;
  onClearAll: () => void;
  onExport: () => void;
}

const AUDIT_META: Record<AuditKind, { label: string; icon: LucideIcon }> = {
  fund: { label: "Fund", icon: Wallet },
  intake: { label: "Request logged", icon: MessageSquarePlus },
  approve: { label: "Full approval", icon: CheckCircle2 },
  partial: { label: "Partial award", icon: MinusCircle },
  decline: { label: "Declined", icon: XCircle },
  plan: { label: "Plan committed", icon: Scale },
};

function Ledger({ state, onSetFund, onLoadDemo, onClearAll, onExport }: LedgerProps) {
  const committed = getCommitted(state);
  const available = getAvailable(state);
  const [fundInput, setFundInput] = useState(String(state.fundTotal));
  const [fundError, setFundError] = useState("");
  const [confirmAction, setConfirmAction] = useState<"demo" | "clear" | null>(null);

  useEffect(() => {
    setFundInput(String(state.fundTotal));
    setFundError("");
  }, [state.fundTotal]);

  const spendByCategory = useMemo(() => {
    const totals = new Map<AidCategory, number>();
    for (const request of state.requests) {
      if (request.status === "pending") continue;
      const award = request.amountAwarded ?? 0;
      if (award <= 0) continue;
      totals.set(request.category, (totals.get(request.category) ?? 0) + award);
    }
    return [...totals.entries()]
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);
  }, [state.requests]);

  const spendTotal = spendByCategory.reduce((sum, item) => sum + item.amount, 0);
  const helped = state.requests.filter(
    (request) =>
      request.status !== "pending" && (request.amountAwarded ?? 0) > 0,
  ).length;
  const auditDescending = useMemo(() => [...state.audit].reverse(), [state.audit]);
  const committedShare = state.fundTotal > 0 ? Math.min(1, committed / state.fundTotal) : 0;

  const handleFundSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (fundInput.trim() === "") {
      setFundError("Enter a fund total. Use 0 to empty the pool.");
      return;
    }
    const total = Number(fundInput);
    if (!Number.isFinite(total) || total < 0) {
      setFundError("Enter a valid fund total of $0 or more.");
      return;
    }
    if (total > 100_000_000) {
      setFundError("Keep the local fund under $100,000,000.");
      return;
    }
    if (total < committed - 0.004) {
      setFundError(
        `Committed awards already total ${formatMoney(committed)}. The fund cannot be set below that. Change those decisions first.`,
      );
      return;
    }
    const rounded = Math.round(total * 100) / 100;
    const ok = onSetFund(rounded);
    if (!ok) {
      setFundError("The fund total could not be updated.");
      return;
    }
    setFundError("");
  };

  return (
    <div className="page page--ledger">
      <header className="page-head">
        <div>
          <p className="eyebrow">
            <span className="eyebrow__rule" aria-hidden="true" />
            Ledger &amp; data
          </p>
          <h1>Every dollar leaves a receipt.</h1>
          <p className="page-head__lede">
            The ledger is append-only: new requests, fund changes, awards and plan commits all land
            here with a time and an amount. The fund itself stays on this device.
          </p>
        </div>
        <div className="page-head__actions">
          <button type="button" className="button button--ghost" onClick={onExport}>
            <Download size={17} strokeWidth={2.1} aria-hidden="true" />
            Export backup
          </button>
        </div>
      </header>

      <div className="ledger-grid">
        <section className="card audit-card" aria-labelledby="audit-title">
          <header className="ledger-card__head">
            <div>
              <h2 id="audit-title">The ledger</h2>
              <p>{pluralize(state.audit.length, "entry", "entries")} · newest first</p>
            </div>
            <span className="ledger-card__icon" aria-hidden="true">
              <ReceiptText size={19} strokeWidth={2} />
            </span>
          </header>

          {auditDescending.length === 0 ? (
            <div className="ledger-empty">
              <span className="ledger-empty__icon" aria-hidden="true">
                <ReceiptText size={24} strokeWidth={1.8} />
              </span>
              <h3>No entries yet.</h3>
              <p>Set a fund, log a request or record a decision and the receipt will appear here.</p>
            </div>
          ) : (
            <ol className="audit-list">
              {auditDescending.map((entry) => {
                const meta = AUDIT_META[entry.kind] ?? AUDIT_META.fund;
                const Icon = meta.icon;
                return (
                  <li key={entry.id} className={`audit-item audit-item--${entry.kind}`}>
                    <span className="audit-item__icon" aria-hidden="true">
                      <Icon size={16} strokeWidth={2.1} />
                    </span>
                    <div className="audit-item__copy">
                      <div className="audit-item__top">
                        <strong>{meta.label}</strong>
                        <time dateTime={entry.at}>{formatDateTime(entry.at)}</time>
                      </div>
                      <p>{entry.message}</p>
                    </div>
                    {entry.amount !== undefined && (
                      <span className="audit-item__amount">{formatMoney(entry.amount)}</span>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        <aside className="ledger-side">
          <section className="card spend-card" aria-labelledby="spend-title">
            <header className="ledger-card__head">
              <div>
                <h2 id="spend-title">Where the aid went</h2>
                <p>Awarded dollars by need category</p>
              </div>
              <span className="ledger-card__icon ledger-card__icon--ember" aria-hidden="true">
                <HandCoins size={19} strokeWidth={2} />
              </span>
            </header>

            <div className="spend-total">
              <span>Total committed</span>
              <strong>{formatMoney(spendTotal)}</strong>
              <small>
                {helped > 0
                  ? `${pluralize(helped, "neighbor")} with an award · ${formatPercent(committedShare)} of the fund`
                  : "No awards recorded yet"}
              </small>
            </div>

            {spendByCategory.length > 0 ? (
              <ul className="spend-list">
                {spendByCategory.map((item) => {
                  const width = spendByCategory[0].amount > 0 ? (item.amount / spendByCategory[0].amount) * 100 : 0;
                  return (
                    <li key={item.category} className="spend-row">
                      <div className="spend-row__top">
                        <span>{CATEGORY_META[item.category].label}</span>
                        <strong>{formatMoney(item.amount)}</strong>
                      </div>
                      <div className="spend-bar" aria-hidden="true">
                        <span
                          style={{ width: `${Math.max(3, width)}%` }}
                          className={`spend-bar__fill spend-bar__fill--${item.category}`}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="spend-empty">
                Once you approve a request, its award is grouped here by category so the room can see
                where the fund is going.
              </p>
            )}
          </section>

          <section className="card settings-card" aria-labelledby="fund-settings-title">
            <header className="ledger-card__head">
              <div>
                <h2 id="fund-settings-title">Fund &amp; data</h2>
                <p>Everything lives in this browser</p>
              </div>
            </header>

            <form className="fund-form" onSubmit={handleFundSubmit} noValidate>
              <label htmlFor="fund-total">Fund total</label>
              <div className="fund-form__row">
                <div className={`money-input${fundError ? " has-error" : ""}`}>
                  <span aria-hidden="true">$</span>
                  <input
                    id="fund-total"
                    name="fund-total"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    max="100000000"
                    step="0.01"
                    value={fundInput}
                    onChange={(event) => {
                      setFundInput(event.target.value);
                      setFundError("");
                    }}
                    aria-describedby="fund-help fund-error"
                    aria-invalid={!!fundError}
                  />
                </div>
                <button type="submit" className="button button--primary button--small">
                  <Save size={16} strokeWidth={2.2} aria-hidden="true" />
                  Save fund
                </button>
              </div>
              <p className="field-hint" id="fund-help">
                Committed {formatMoney(committed)} · Available {formatMoney(available)}
              </p>
              {fundError && (
                <p className="field-error" id="fund-error" role="alert">
                  {fundError}
                </p>
              )}
            </form>

            <div className="settings-divider" />

            <div className="data-actions">
              <button type="button" className="data-button" onClick={onExport}>
                <span className="data-button__icon" aria-hidden="true">
                  <Download size={17} strokeWidth={2} />
                </span>
                <span>
                  <strong>Export backup</strong>
                  <small>Download the ledger and fund as JSON.</small>
                </span>
              </button>
              <button type="button" className="data-button" onClick={() => setConfirmAction("demo")}>
                <span className="data-button__icon" aria-hidden="true">
                  <FlaskConical size={17} strokeWidth={2} />
                </span>
                <span>
                  <strong>Load demo fund</strong>
                  <small>Replace this device&apos;s data with six sample requests.</small>
                </span>
              </button>
              <button
                type="button"
                className="data-button data-button--danger"
                onClick={() => setConfirmAction("clear")}
              >
                <span className="data-button__icon" aria-hidden="true">
                  <Trash2 size={17} strokeWidth={2} />
                </span>
                <span>
                  <strong>Start fresh</strong>
                  <small>Clear every request, decision and ledger entry.</small>
                </span>
              </button>
            </div>

            <p className="settings-note">
              <Info size={15} strokeWidth={2} aria-hidden="true" />
              No account, server or analytics. Clearing browser data for this site also clears the
              fund, so export a backup if the ledger matters.
            </p>
          </section>
        </aside>
      </div>

      {confirmAction && (
        <Modal
          size="sm"
          eyebrow={confirmAction === "demo" ? "Replace local data" : "Clear local data"}
          title={confirmAction === "demo" ? "Load the demo fund?" : "Start with a clean slate?"}
          onClose={() => setConfirmAction(null)}
          footer={
            <>
              <button
                type="button"
                className="button button--ghost"
                onClick={() => setConfirmAction(null)}
                data-autofocus="true"
              >
                Cancel
              </button>
              {confirmAction === "demo" ? (
                <button
                  type="button"
                  className="button button--primary"
                  onClick={() => {
                    onLoadDemo();
                    setConfirmAction(null);
                  }}
                >
                  <RotateCcw size={17} strokeWidth={2.2} aria-hidden="true" />
                  Load demo
                </button>
              ) : (
                <button
                  type="button"
                  className="button button--danger"
                  onClick={() => {
                    onClearAll();
                    setConfirmAction(null);
                  }}
                >
                  <Trash2 size={17} strokeWidth={2.2} aria-hidden="true" />
                  Clear everything
                </button>
              )}
            </>
          }
        >
          <p className="confirm-lede">
            {confirmAction === "demo" ? (
              <>
                This replaces the requests, decisions, ledger and fund currently on this device with{" "}
                <strong>six sample requests</strong> and a <strong>$2,400</strong> pool.
              </>
            ) : (
              <>
                This permanently removes <strong>all requests, decisions and ledger entries</strong>{" "}
                from this device, and sets the fund to $0. Export a backup first if you want to keep a
                copy.
              </>
            )}
          </p>
          <p className="modal-note">
            <Info size={15} strokeWidth={2} aria-hidden="true" />
            This only affects data stored in this browser. It cannot be undone.
          </p>
        </Modal>
      )}
    </div>
  );
}

export default Ledger;
