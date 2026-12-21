import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Info, TriangleAlert, X } from "lucide-react";
import Header, { BrandMark } from "./components/Header";
import Overview from "./pages/Overview";
import Intake from "./pages/Intake";
import Queue from "./pages/Queue";
import Allocation from "./pages/Allocation";
import Ledger from "./pages/Ledger";
import type { AidCategory, AppState, AppTab, NewRequestInput } from "./types";
import type { AllocationPlan } from "./lib/allocation";
import { formatMoney, pluralize } from "./lib/format";
import {
  addRequest,
  commitPlan,
  createDemoState,
  createEmptyState,
  decideRequest,
  loadState,
  saveState,
  setFundTotal,
  withModelCorrection,
  type DecisionStatus,
} from "./lib/state";

interface ToastState {
  id: number;
  message: string;
  tone: "success" | "info" | "error";
}

const TAB_TITLES: Record<AppTab, string> = {
  overview: "Overview",
  intake: "Intake",
  queue: "Review queue",
  allocate: "Allocate",
  ledger: "Ledger & data",
};

function App() {
  const [state, setState] = useState<AppState>(() => loadState(window.localStorage));
  const [tab, setTab] = useState<AppTab>("overview");
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimer = useRef<number | null>(null);

  useEffect(() => {
    saveState(state, window.localStorage);
  }, [state]);

  useEffect(() => {
    document.title = `${TAB_TITLES[tab]} · Warmfront`;
  }, [tab]);

  useEffect(
    () => () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  const notify = useCallback((message: string, tone: ToastState["tone"] = "success") => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), message, tone });
    toastTimer.current = window.setTimeout(() => setToast(null), 4200);
  }, []);

  const handleNavigate = useCallback((next: AppTab) => {
    setTab(next);
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  }, []);

  const handleSubmitRequest = useCallback(
    (input: NewRequestInput, model: { category: AidCategory; confidence: number }) => {
      setState((previous) => {
        const corrected = withModelCorrection(previous, input, model);
        return addRequest(corrected, input, model, new Date());
      });
      notify(`${input.alias.trim()}'s request is in the queue.`);
      handleNavigate("queue");
    },
    [handleNavigate, notify],
  );

  const handleDecide = useCallback(
    (id: string, status: DecisionStatus, amount: number, note: string): boolean => {
      const next = decideRequest(state, id, status, amount, note, new Date());
      if (next === state) return false;
      setState(next);
      notify("Decision saved to the ledger.");
      return true;
    },
    [notify, state],
  );

  const handleSetFund = useCallback(
    (total: number): boolean => {
      if (Math.abs(total - state.fundTotal) < 0.004) {
        notify(`The fund is already set to ${formatMoney(state.fundTotal)}.`, "info");
        return true;
      }
      const next = setFundTotal(state, total, new Date());
      if (next === state) {
        notify("The fund could not be changed. Make sure it covers committed awards.", "error");
        return false;
      }
      setState(next);
      notify(
        next.fundTotal > 0
          ? `Fund set to ${formatMoney(next.fundTotal)}.`
          : "Fund set to $0. The pool is empty.",
        "success",
      );
      return true;
    },
    [notify, state],
  );

  const handleCommitPlan = useCallback(
    (plan: AllocationPlan) => {
      const next = commitPlan(state, plan, new Date());
      if (next === state) {
        notify("That plan is no longer current. Review the queue and try again.", "error");
        return;
      }
      setState(next);
      const helped = plan.rows.filter((row) => row.outcome !== "none").length;
      notify(
        `Plan committed — ${pluralize(helped, "neighbor")} funded and recorded in the ledger.`,
        "success",
      );
    },
    [notify, state],
  );

  const handleLoadDemo = useCallback(() => {
    setState(createDemoState(new Date()));
    notify("Demo fund loaded: six requests and $2,400 to allocate.", "success");
    handleNavigate("overview");
  }, [handleNavigate, notify]);

  const handleClearAll = useCallback(() => {
    setState(createEmptyState(0));
    notify("All local data cleared. The fund is empty.", "info");
    handleNavigate("overview");
  }, [handleNavigate, notify]);

  const handleExport = useCallback(() => {
    const payload = JSON.stringify(
      { app: "Warmfront", exportedAt: new Date().toISOString(), state },
      null,
      2,
    );
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `warmfront-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify("Backup downloaded.");
  }, [notify, state]);

  const pendingCount = state.requests.filter((request) => request.status === "pending").length;

  return (
    <div className="app">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <Header tab={tab} pendingCount={pendingCount} onNavigate={handleNavigate} />

      <main id="main-content" className="main" tabIndex={-1}>
        {tab === "overview" && <Overview state={state} onNavigate={handleNavigate} />}
        {tab === "intake" && <Intake state={state} onSubmit={handleSubmitRequest} />}
        {tab === "queue" && (
          <Queue state={state} onDecide={handleDecide} onNavigate={handleNavigate} />
        )}
        {tab === "allocate" && (
          <Allocation state={state} onCommitPlan={handleCommitPlan} onNavigate={handleNavigate} />
        )}
        {tab === "ledger" && (
          <Ledger
            state={state}
            onSetFund={handleSetFund}
            onLoadDemo={handleLoadDemo}
            onClearAll={handleClearAll}
            onExport={handleExport}
          />
        )}
      </main>

      <footer className="site-footer">
        <div className="site-footer__inner">
          <div className="site-footer__brand">
            <BrandMark size={30} />
            <span>
              <strong>Warmfront</strong>
              <small>Winter aid, allocated fairly.</small>
            </span>
          </div>
          <p>No accounts. No servers. No tracking. Just a fund, a rule and a receipt.</p>
        </div>
      </footer>

      {toast && (
        <div
          key={toast.id}
          className={`toast toast--${toast.tone}`}
          role={toast.tone === "error" ? "alert" : "status"}
          aria-live={toast.tone === "error" ? "assertive" : "polite"}
        >
          <span className="toast__icon" aria-hidden="true">
            {toast.tone === "success" ? (
              <CheckCircle2 size={19} strokeWidth={2.2} />
            ) : toast.tone === "error" ? (
              <TriangleAlert size={19} strokeWidth={2.2} />
            ) : (
              <Info size={19} strokeWidth={2.2} />
            )}
          </span>
          <span className="toast__message">{toast.message}</span>
          <button type="button" className="toast__close" onClick={() => setToast(null)} aria-label="Dismiss notification">
            <X size={16} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
