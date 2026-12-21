import { Ear, House, ListChecks, LockKeyhole, ReceiptText, Scale } from "lucide-react";
import type { AppTab } from "../types";

const NAV_ITEMS: Array<{ id: AppTab; label: string; icon: typeof House }> = [
  { id: "overview", label: "Overview", icon: House },
  { id: "intake", label: "Intake", icon: Ear },
  { id: "queue", label: "Queue", icon: ListChecks },
  { id: "allocate", label: "Allocate", icon: Scale },
  { id: "ledger", label: "Ledger", icon: ReceiptText },
];

export function BrandMark({ size = 40 }: { size?: number }) {
  return (
    <svg
      className="brand-mark"
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="12" fill="#15332E" />
      <path
        d="M20.4 7.8c.9 6.2 8.1 8.6 8.1 15.2a8.4 8.4 0 0 1-16.8 0c0-3.7 1.9-5.8 4.1-7.9-.1 2.7.6 4.1 1.9 5.2-.1-4.1.8-8.4 2.7-12.5Z"
        fill="#F0B24B"
      />
      <path
        d="M20.2 19.8c.4 3.1 3.6 4.2 3.6 7.2a3.8 3.8 0 0 1-7.6 0c0-2.1 1.6-3.2 2.6-4.6.1 1.1.5 1.8 1 2.2-.2-1.8-.1-3.3.4-4.8Z"
        fill="#FFF9EE"
      />
      <path d="M8 33.2h24" stroke="#F0B24B" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

interface HeaderProps {
  tab: AppTab;
  pendingCount: number;
  onNavigate: (tab: AppTab) => void;
}

function Header({ tab, pendingCount, onNavigate }: HeaderProps) {
  return (
    <header className="topbar">
      <div className="topbar__inner">
        <button
          type="button"
          className="brand"
          onClick={() => onNavigate("overview")}
          aria-label="Warmfront, go to overview"
        >
          <BrandMark />
          <span className="brand__text">
            <strong>Warmfront</strong>
            <small>Winter aid, allocated fairly</small>
          </span>
        </button>

        <nav className="nav" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav__item${active ? " is-active" : ""}`}
                onClick={() => onNavigate(item.id)}
                aria-current={active ? "page" : undefined}
              >
                <Icon size={16} strokeWidth={2} aria-hidden="true" />
                <span>{item.label}</span>
                {item.id === "queue" && pendingCount > 0 && (
                  <span className="nav__count" aria-label={`${pendingCount} awaiting review`}>
                    {pendingCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div
          className="local-pill"
          title="Your fund data and the intake model stay in this browser."
          aria-label="On this device. Your fund data and the intake model stay in this browser."
        >
          <LockKeyhole size={14} strokeWidth={2.2} aria-hidden="true" />
          <span>On this device</span>
        </div>
      </div>
    </header>
  );
}

export default Header;
