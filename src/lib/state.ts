import type {
  AidCategory,
  AidRequest,
  AppState,
  AuditEntry,
  AuditKind,
  NewRequestInput,
  RequestStatus,
} from "../types";
import { CATEGORIES } from "../types";
import { CATEGORY_META } from "./catalog";
import { classifyNeed } from "./classifier";
import { formatMoney, normalizeExample } from "./format";
import { scoreRequest } from "./priority";
import type { AllocationPlan } from "./allocation";

export const STORAGE_KEY = "warmfront.state.v1";
export const DEFAULT_FUND = 2400;

export type DecisionStatus = Exclude<RequestStatus, "pending">;

function uid(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${random}`;
}

function makeAudit(
  kind: AuditKind,
  message: string,
  at: string,
  amount?: number,
): AuditEntry {
  const entry: AuditEntry = { id: uid("aud"), at, kind, message };
  if (amount !== undefined) entry.amount = amount;
  return entry;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function getCommitted(state: AppState): number {
  const cents = state.requests.reduce(
    (sum, request) =>
      sum + (request.status === "pending" ? 0 : Math.round((request.amountAwarded ?? 0) * 100)),
    0,
  );
  return cents / 100;
}

export function getAvailable(state: AppState): number {
  return Math.max(0, roundMoney(state.fundTotal - getCommitted(state)));
}

/** Funds available to one request, including any award it already holds. */
export function getAvailableForRequest(state: AppState, requestId: string): number {
  const existing = state.requests.find((request) => request.id === requestId);
  const held = existing && existing.status !== "pending" ? (existing.amountAwarded ?? 0) : 0;
  return roundMoney(getAvailable(state) + held);
}

interface SeedRequest {
  alias: string;
  rawText: string;
  category: AidCategory;
  amountRequested: number;
  householdSize: number;
  urgency: NewRequestInput["urgency"];
  flags: NewRequestInput["flags"];
}

const SEED_REQUESTS: SeedRequest[] = [
  {
    alias: "Rosa M.",
    rawText:
      "The furnace stopped on the first freezing night. My landlord has not answered, and my two kids are sleeping in coats. I need a repair or a space heater today.",
    category: "heating",
    amountRequested: 960,
    householdSize: 3,
    urgency: "today",
    flags: { noHeat: true, children: true, olderAdult: false, disability: false, medical: false },
  },
  {
    alias: "Sam O.",
    rawText:
      "I ran out of my insulin and the pharmacy will not refill it without the copay. I need my prescription today so I can get through the week.",
    category: "medicine",
    amountRequested: 210,
    householdSize: 1,
    urgency: "today",
    flags: { noHeat: false, children: false, olderAdult: false, disability: false, medical: true },
  },
  {
    alias: "June A.",
    rawText:
      "My hours were cut and I am short on rent. The late fees start Friday. I have an older adult at home and no way to cover the full housing payment.",
    category: "housing",
    amountRequested: 1150,
    householdSize: 2,
    urgency: "week",
    flags: { noHeat: false, children: false, olderAdult: true, disability: false, medical: false },
  },
  {
    alias: "Mina K.",
    rawText:
      "The children have outgrown their winter coats and boots. I need warm clothes and gloves so they can walk to school without getting soaked and freezing.",
    category: "clothing",
    amountRequested: 320,
    householdSize: 4,
    urgency: "week",
    flags: { noHeat: false, children: true, olderAdult: false, disability: false, medical: false },
  },
  {
    alias: "Eli P.",
    rawText:
      "I paid for a car repair and now there is no food in the house. We need groceries for the week, especially baby formula and school meals.",
    category: "food",
    amountRequested: 260,
    householdSize: 3,
    urgency: "today",
    flags: { noHeat: false, children: true, olderAdult: false, disability: false, medical: false },
  },
  {
    alias: "Tariq B.",
    rawText:
      "I start a new job on Monday but cannot afford a bus pass. I need bus fare and a ride to work until my first paycheck arrives.",
    category: "transport",
    amountRequested: 140,
    householdSize: 1,
    urgency: "week",
    flags: { noHeat: false, children: false, olderAdult: false, disability: false, medical: false },
  },
];

export function makeSeedRequests(now: Date = new Date()): AidRequest[] {
  const base = now.getTime();
  return SEED_REQUESTS.map((seed, index) => {
    const createdAt = new Date(base - (SEED_REQUESTS.length - index) * 26 * 60 * 1000).toISOString();
    const classification = classifyNeed(seed.rawText);
    const flags = { ...seed.flags };
    return {
      id: `demo-${index + 1}-${seed.category}`,
      alias: seed.alias,
      rawText: seed.rawText,
      category: seed.category,
      modelCategory: classification.category,
      categoryConfidence: classification.confidence,
      categorySource: classification.category === seed.category ? "model" : "user",
      amountRequested: seed.amountRequested,
      householdSize: seed.householdSize,
      urgency: seed.urgency,
      flags,
      status: "pending",
      createdAt,
      score: scoreRequest({
        urgency: seed.urgency,
        householdSize: seed.householdSize,
        flags,
        rawText: seed.rawText,
      }),
    };
  });
}

export function createDemoState(now: Date = new Date()): AppState {
  const requests = makeSeedRequests(now);
  const base = now.getTime();
  const audit: AuditEntry[] = [
    makeAudit(
      "fund",
      `Fund opened with ${formatMoney(DEFAULT_FUND)}.`,
      new Date(base - 7 * 60 * 60 * 1000).toISOString(),
      DEFAULT_FUND,
    ),
    ...requests.map((request) =>
      makeAudit(
        "intake",
        `New request from ${request.alias}: ${formatMoney(request.amountRequested)} for ${CATEGORY_META[request.category].label.toLowerCase()}.`,
        request.createdAt,
        request.amountRequested,
      ),
    ),
  ];

  return {
    version: 1,
    fundTotal: DEFAULT_FUND,
    requests,
    audit,
    modelCorrections: {},
  };
}

export function createEmptyState(fundTotal = 0): AppState {
  const state: AppState = {
    version: 1,
    fundTotal: roundMoney(Math.max(0, fundTotal)),
    requests: [],
    audit: [],
    modelCorrections: {},
  };
  if (state.fundTotal > 0) {
    state.audit.push(
      makeAudit(
        "fund",
        `Fund opened with ${formatMoney(state.fundTotal)}.`,
        new Date().toISOString(),
        state.fundTotal,
      ),
    );
  }
  return state;
}

function isAppState(value: unknown): value is AppState {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<AppState>;
  return (
    candidate.version === 1 &&
    typeof candidate.fundTotal === "number" &&
    Number.isFinite(candidate.fundTotal) &&
    candidate.fundTotal >= 0 &&
    Array.isArray(candidate.requests) &&
    Array.isArray(candidate.audit) &&
    !!candidate.modelCorrections &&
    typeof candidate.modelCorrections === "object"
  );
}

export function loadState(storage?: Pick<Storage, "getItem">): AppState {
  if (!storage) return createDemoState();
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return createDemoState();
    const parsed: unknown = JSON.parse(raw);
    if (!isAppState(parsed)) return createDemoState();
    const sanitizedCorrections: Record<string, AidCategory> = {};
    for (const [phrase, category] of Object.entries(parsed.modelCorrections)) {
      if (typeof phrase === "string" && CATEGORIES.includes(category as AidCategory)) {
        sanitizedCorrections[phrase] = category as AidCategory;
      }
    }
    return {
      version: 1,
      fundTotal: roundMoney(parsed.fundTotal),
      requests: parsed.requests.filter(
        (request): request is AidRequest =>
          !!request &&
          typeof request.id === "string" &&
          typeof request.alias === "string" &&
          typeof request.rawText === "string" &&
          typeof request.amountRequested === "number" &&
          !!request.score &&
          Array.isArray(request.score.parts) &&
          !!request.flags,
      ),
      audit: parsed.audit.filter(
        (entry): entry is AuditEntry =>
          !!entry && typeof entry.id === "string" && typeof entry.message === "string",
      ),
      modelCorrections: sanitizedCorrections,
    };
  } catch {
    return createDemoState();
  }
}

export function saveState(state: AppState, storage?: Pick<Storage, "setItem">): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function recordCorrection(
  state: AppState,
  rawText: string,
  category: AidCategory,
): AppState {
  const phrase = normalizeExample(rawText);
  if (phrase.length < 3 || !CATEGORIES.includes(category)) return state;
  const merged = { ...state.modelCorrections, [phrase]: category };
  const entries = Object.entries(merged);
  const trimmed = entries.length > 40 ? Object.fromEntries(entries.slice(-40)) : merged;
  return { ...state, modelCorrections: trimmed };
}

export function addRequest(
  state: AppState,
  input: NewRequestInput,
  model: { category: AidCategory; confidence: number },
  now: Date = new Date(),
): AppState {
  const rawText = input.rawText.trim();
  const alias = input.alias.trim() || "Anonymous neighbor";
  if (!rawText) return state;

  const amountRequested = roundMoney(Math.max(0, input.amountRequested));
  if (amountRequested <= 0) return state;

  const householdSize = Math.max(1, Math.round(input.householdSize));
  const flags = { ...input.flags };
  const category = CATEGORIES.includes(input.category) ? input.category : "other";
  const categorySource: AidRequest["categorySource"] =
    category === model.category ? "model" : "user";
  const request: AidRequest = {
    id: uid("req"),
    alias,
    rawText,
    category,
    modelCategory: model.category,
    categoryConfidence: model.confidence,
    categorySource,
    amountRequested,
    householdSize,
    urgency: input.urgency,
    flags,
    status: "pending",
    createdAt: now.toISOString(),
    score: scoreRequest({ urgency: input.urgency, householdSize, flags, rawText }),
  };

  return {
    ...state,
    requests: [request, ...state.requests],
    audit: [
      ...state.audit,
      makeAudit(
        "intake",
        `New request from ${alias}: ${formatMoney(amountRequested)} for ${CATEGORY_META[category].label.toLowerCase()}.`,
        request.createdAt,
        amountRequested,
      ),
    ],
  };
}

export function withModelCorrection(
  state: AppState,
  input: NewRequestInput,
  model: { category: AidCategory; confidence: number },
): AppState {
  if (input.category === model.category) return state;
  return recordCorrection(state, input.rawText, input.category);
}

function shortMoney(value: number): string {
  return formatMoney(value);
}

function auditMessageFor(
  request: AidRequest,
  status: DecisionStatus,
  amount: number,
): string {
  const category = CATEGORY_META[request.category].label.toLowerCase();
  if (status === "approved") {
    return `Approved ${shortMoney(amount)} for ${request.alias} (${category}).`;
  }
  if (status === "partial") {
    return `Partially approved ${shortMoney(amount)} of ${shortMoney(request.amountRequested)} for ${request.alias} (${category}).`;
  }
  return `Declined ${request.alias}'s ${shortMoney(request.amountRequested)} request for ${category}.`;
}

/** Apply a validated decision, updating the request and appending an audit entry. */
function applyDecision(
  state: AppState,
  request: AidRequest,
  status: DecisionStatus,
  amount: number,
  note: string,
  now: Date,
): AppState {
  const award = status === "declined" ? 0 : roundMoney(amount);
  const updated: AidRequest = {
    ...request,
    status,
    amountAwarded: award,
    decisionNote: note || undefined,
  };
  return {
    ...state,
    requests: state.requests.map((item) => (item.id === request.id ? updated : item)),
    audit: [
      ...state.audit,
      makeAudit(
        status === "approved" ? "approve" : status === "partial" ? "partial" : "decline",
        auditMessageFor(request, status, award),
        now.toISOString(),
        award,
      ),
    ],
  };
}

export function decideRequest(
  state: AppState,
  requestId: string,
  status: DecisionStatus,
  amount: number,
  note = "",
  now: Date = new Date(),
): AppState {
  const request = state.requests.find((item) => item.id === requestId);
  if (!request) return state;

  const available = getAvailableForRequest(state, requestId);
  const cleanNote = note.trim().slice(0, 240);
  let award: number;

  if (status === "declined") {
    award = 0;
  } else if (status === "approved") {
    award = roundMoney(request.amountRequested);
    if (award > available + 0.004) return state;
  } else {
    award = roundMoney(amount);
    if (!Number.isFinite(award) || award <= 0) return state;
    if (award >= request.amountRequested - 0.004) return state;
    if (award > available + 0.004) return state;
  }

  return applyDecision(state, request, status, award, cleanNote, now);
}

export function setFundTotal(
  state: AppState,
  total: number,
  now: Date = new Date(),
): AppState {
  if (!Number.isFinite(total)) return state;
  const next = roundMoney(Math.max(0, total));
  if (next < getCommitted(state) - 0.004) return state;
  if (Math.abs(next - state.fundTotal) < 0.004) return state;
  const message =
    state.fundTotal > 0
      ? `Fund updated from ${formatMoney(state.fundTotal)} to ${formatMoney(next)}.`
      : `Fund opened with ${formatMoney(next)}.`;
  return {
    ...state,
    fundTotal: next,
    audit: [...state.audit, makeAudit("fund", message, now.toISOString(), next)],
  };
}

/**
 * Turn a live allocation plan into recorded decisions. Only requests that are still
 * pending are touched; this keeps a stale plan from overwriting a manual decision.
 */
export function commitPlan(
  state: AppState,
  plan: AllocationPlan,
  now: Date = new Date(),
): AppState {
  const pendingById = new Map(
    state.requests.filter((request) => request.status === "pending").map((request) => [request.id, request]),
  );
  const travelRows = plan.rows.filter((row) => pendingById.has(row.id));
  if (travelRows.length === 0) return state;

  const availableBefore = getAvailable(state);
  const plannedCents = travelRows.reduce((sum, row) => sum + Math.round(row.recommended * 100), 0);
  if (plannedCents > Math.round(availableBefore * 100)) return state;

  let next = state;
  let distributedCents = 0;
  let helped = 0;

  travelRows.forEach((row, index) => {
    const request = pendingById.get(row.id);
    if (!request) return;
    const awardCents = Math.max(0, Math.round(row.recommended * 100));
    if (awardCents > Math.round(request.amountRequested * 100)) return;
    let status: DecisionStatus;
    if (awardCents === 0) status = "declined";
    else if (awardCents >= Math.round(request.amountRequested * 100)) status = "approved";
    else status = "partial";
    next = applyDecision(
      next,
      request,
      status,
      awardCents / 100,
      "Allocated by the transparent weighted plan.",
      new Date(now.getTime() + index),
    );
    distributedCents += awardCents;
    if (awardCents > 0) helped += 1;
  });

  const leftoverCents = Math.max(0, Math.round(availableBefore * 100) - distributedCents);
  return {
    ...next,
    audit: [
      ...next.audit,
      makeAudit(
        "plan",
        `Allocation plan committed: ${formatMoney(distributedCents / 100)} across ${helped} of ${travelRows.length} open requests; ${formatMoney(leftoverCents / 100)} stays available.`,
        new Date(now.getTime() + travelRows.length).toISOString(),
        distributedCents / 100,
      ),
    ],
  };
}
