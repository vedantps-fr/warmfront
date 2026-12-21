export const CATEGORIES = [
  "heating",
  "food",
  "medicine",
  "housing",
  "clothing",
  "transport",
  "other",
] as const;

export type AidCategory = (typeof CATEGORIES)[number];

export type Urgency = "today" | "week" | "month";

export type RequestStatus = "pending" | "approved" | "partial" | "declined";

export interface VulnerabilityFlags {
  noHeat: boolean;
  children: boolean;
  olderAdult: boolean;
  disability: boolean;
  medical: boolean;
}

export interface ScorePart {
  label: string;
  points: number;
  detail: string;
}

export type ScoreBand = "Critical" | "High" | "Medium" | "Steady";

export interface PriorityScore {
  total: number;
  band: ScoreBand;
  parts: ScorePart[];
}

export interface AidRequest {
  id: string;
  alias: string;
  rawText: string;
  category: AidCategory;
  modelCategory: AidCategory;
  categoryConfidence: number;
  categorySource: "model" | "user";
  amountRequested: number;
  householdSize: number;
  urgency: Urgency;
  flags: VulnerabilityFlags;
  status: RequestStatus;
  amountAwarded?: number;
  createdAt: string;
  score: PriorityScore;
  decisionNote?: string;
}

export type AuditKind = "fund" | "intake" | "approve" | "partial" | "decline" | "plan";

export interface AuditEntry {
  id: string;
  at: string;
  kind: AuditKind;
  message: string;
  amount?: number;
}

export interface AppState {
  version: 1;
  fundTotal: number;
  requests: AidRequest[];
  audit: AuditEntry[];
  modelCorrections: Record<string, AidCategory>;
}

export interface NewRequestInput {
  alias: string;
  rawText: string;
  category: AidCategory;
  categorySource: "model" | "user";
  amountRequested: number;
  householdSize: number;
  urgency: Urgency;
  flags: VulnerabilityFlags;
}

export type AppTab = "overview" | "intake" | "queue" | "allocate" | "ledger";
