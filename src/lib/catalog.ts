import type { AidCategory, ScoreBand, Urgency, VulnerabilityFlags } from "../types";

export const CATEGORY_META: Record<AidCategory, { label: string; short: string; description: string }> = {
  heating: {
    label: "Heating",
    short: "Heat",
    description: "Utility bills, furnace repair, fuel delivery, or safe heating equipment.",
  },
  food: {
    label: "Food",
    short: "Food",
    description: "Groceries, formula, school meals, or a warm meal for the household.",
  },
  medicine: {
    label: "Medicine",
    short: "Health",
    description: "Prescriptions, medical supplies, copays, or a needed appointment.",
  },
  housing: {
    label: "Housing",
    short: "Housing",
    description: "Rent shortfalls, shelter, a safe place to sleep, or urgent repairs.",
  },
  clothing: {
    label: "Winter clothing",
    short: "Gear",
    description: "Coats, boots, blankets, gloves, or other cold-weather essentials.",
  },
  transport: {
    label: "Transport",
    short: "Rides",
    description: "Bus fare, fuel, transit passes, or a ride to care and work.",
  },
  other: {
    label: "Other essentials",
    short: "Other",
    description: "A winter need that does not fit another category.",
  },
};

export const URGENCY_META: Record<Urgency, { label: string; short: string; detail: string }> = {
  today: { label: "Today", short: "Today", detail: "Needs help today" },
  week: { label: "This week", short: "This week", detail: "Needs help this week" },
  month: { label: "This month", short: "This month", detail: "Needs help this month" },
};

export const FLAG_META: Record<keyof VulnerabilityFlags, { label: string; points: number }> = {
  noHeat: { label: "No heat at home", points: 10 },
  medical: { label: "Urgent medical need", points: 8 },
  children: { label: "Young children at home", points: 5 },
  olderAdult: { label: "Older adult at home", points: 5 },
  disability: { label: "Disability or mobility need", points: 5 },
};

export const BAND_META: Record<ScoreBand, { label: string; tone: string }> = {
  Critical: { label: "Critical", tone: "critical" },
  High: { label: "High", tone: "high" },
  Medium: { label: "Medium", tone: "medium" },
  Steady: { label: "Steady", tone: "steady" },
};
