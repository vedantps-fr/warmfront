import { CATEGORIES, type AidCategory } from "../types";

/**
 * A small, transparent, on-device text classifier.
 * It is a multinomial Naive Bayes model trained from labeled seed phrases.
 * No network, no API keys, and no text ever leaves the browser.
 */

const STOPWORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "been",
  "but",
  "by",
  "can",
  "could",
  "did",
  "do",
  "does",
  "for",
  "from",
  "had",
  "has",
  "have",
  "he",
  "her",
  "him",
  "his",
  "how",
  "i",
  "if",
  "in",
  "into",
  "is",
  "it",
  "its",
  "just",
  "me",
  "more",
  "my",
  "need",
  "of",
  "on",
  "or",
  "our",
  "out",
  "over",
  "she",
  "so",
  "some",
  "still",
  "than",
  "that",
  "the",
  "their",
  "them",
  "then",
  "there",
  "these",
  "they",
  "this",
  "those",
  "to",
  "too",
  "up",
  "us",
  "very",
  "was",
  "we",
  "were",
  "what",
  "when",
  "where",
  "which",
  "who",
  "will",
  "with",
  "would",
  "you",
  "your",
]);

const SEED_PHRASES: Record<AidCategory, string[]> = {
  heating: [
    "heating bill",
    "furnace broke",
    "no heat",
    "gas bill",
    "electric heater",
    "keep the house warm",
    "oil delivery",
    "boiler repair",
    "space heater",
    "utility shutoff notice",
    "gas was shut off",
    "heat is out",
    "furnace repair",
    "reconnection fee",
  ],
  food: [
    "groceries",
    "grocery bill",
    "food bank",
    "feed my family",
    "no food",
    "ran out of food",
    "hungry",
    "baby formula",
    "diapers",
    "meal delivery",
    "warm meal",
    "school meals",
    "food for the week",
  ],
  medicine: [
    "prescription",
    "insulin",
    "medication",
    "pharmacy",
    "doctor visit",
    "medical bill",
    "inhaler",
    "antibiotics",
    "copay",
    "health supplies",
    "refill",
    "dialysis",
    "medicine",
  ],
  housing: [
    "rent overdue",
    "eviction notice",
    "emergency shelter",
    "hotel voucher",
    "roof leaking",
    "temporary housing",
    "behind on rent",
    "short on rent",
    "rent is short",
    "late fees",
    "place to stay",
    "housing",
  ],
  clothing: [
    "winter coat",
    "boots",
    "blankets",
    "warm clothes",
    "gloves",
    "hat and scarf",
    "sleeping bag",
    "thermal socks",
    "jacket",
    "winter gear",
    "stay warm on the walk",
  ],
  transport: [
    "bus fare",
    "gas money",
    "ride to appointment",
    "tow truck",
    "car repair",
    "transit card",
    "transport to shelter",
    "taxi to hospital",
    "new tire",
    "get to dialysis",
    "get to work",
    "ride to work",
    "bus pass",
  ],
  other: [
    "phone bill",
    "internet bill",
    "school supplies",
    "baby supplies",
    "pet food",
    "replacement id",
    "documents",
    "storage unit",
    "essential supplies",
  ],
};

export interface Classification {
  category: AidCategory;
  confidence: number;
  scores: Record<AidCategory, number>;
}

function stem(word: string): string {
  if (word.length > 4 && word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  if (word.length > 4 && word.endsWith("ing")) return word.slice(0, -3);
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 1 && !STOPWORDS.has(token) && !/^\d+$/.test(token))
    .map(stem)
    .filter((token) => !STOPWORDS.has(token));
}

interface Model {
  counts: Map<AidCategory, Map<string, number>>;
  totals: Map<AidCategory, number>;
  vocabulary: Set<string>;
}

function emptyModel(): Model {
  return {
    counts: new Map(CATEGORIES.map((category) => [category, new Map<string, number>()])),
    totals: new Map(CATEGORIES.map((category) => [category, 0])),
    vocabulary: new Set<string>(),
  };
}

function addExample(model: Model, text: string, category: AidCategory, weight: number): void {
  const tokens = tokenize(text);
  const counts = model.counts.get(category)!;
  for (const token of tokens) {
    counts.set(token, (counts.get(token) ?? 0) + weight);
    model.vocabulary.add(token);
  }
  model.totals.set(category, (model.totals.get(category) ?? 0) + tokens.length * weight);
}

function buildModel(corrections: Record<string, AidCategory> = {}): Model {
  const model = emptyModel();
  for (const category of CATEGORIES) {
    for (const phrase of SEED_PHRASES[category]) addExample(model, phrase, category, 1);
  }
  // Corrections are short phrases the reviewer explicitly re-labeled. Weight them
  // higher so the model adapts without discarding the original examples.
  for (const [phrase, category] of Object.entries(corrections)) {
    if (CATEGORIES.includes(category)) addExample(model, phrase, category, 3);
  }
  return model;
}

function softmax(logits: number[]): number[] {
  const max = Math.max(...logits);
  const exponents = logits.map((value) => Math.exp(value - max));
  const sum = exponents.reduce((total, value) => total + value, 0);
  return exponents.map((value) => value / sum);
}

export function classifyNeed(
  text: string,
  corrections: Record<string, AidCategory> = {},
): Classification {
  const tokens = tokenize(text);
  const model = buildModel(corrections);
  const vocabularySize = Math.max(1, model.vocabulary.size);

  const hasKnownToken = tokens.some((token) => model.vocabulary.has(token));
  if (!hasKnownToken) {
    const uniform = 1 / CATEGORIES.length;
    return {
      category: "other",
      confidence: uniform,
      scores: Object.fromEntries(CATEGORIES.map((category) => [category, uniform])) as Record<
        AidCategory,
        number
      >,
    };
  }

  const logits = CATEGORIES.map((category) => {
    const counts = model.counts.get(category)!;
    const total = model.totals.get(category)!;
    let logLikelihood = Math.log(1 / CATEGORIES.length);
    for (const token of tokens) {
      const count = counts.get(token) ?? 0;
      logLikelihood += Math.log((count + 1) / (total + vocabularySize));
    }
    return logLikelihood;
  });

  const probabilities = softmax(logits);
  const scores = Object.fromEntries(
    CATEGORIES.map((category, index) => [category, probabilities[index]]),
  ) as Record<AidCategory, number>;

  let bestIndex = 0;
  for (let index = 1; index < CATEGORIES.length; index += 1) {
    if (probabilities[index] > probabilities[bestIndex]) bestIndex = index;
  }

  return {
    category: CATEGORIES[bestIndex],
    confidence: probabilities[bestIndex],
    scores,
  };
}
