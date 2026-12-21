export type ScoreLike = number | { total: number };

export interface AllocationInput {
  id: string;
  amountRequested: number;
  score: ScoreLike;
  createdAt: string;
}

function normalizeScore(score: ScoreLike): number {
  const value = typeof score === "number" ? score : score?.total;
  return Number.isFinite(value) ? Math.max(1, Math.round(value)) : 1;
}

export type AllocationOutcome = "full" | "partial" | "none";

export interface AllocationRow {
  id: string;
  rank: number;
  score: number;
  weight: number;
  requested: number;
  recommended: number;
  outcome: AllocationOutcome;
}

export interface AllocationPlan {
  available: number;
  requested: number;
  recommended: number;
  leftover: number;
  rows: AllocationRow[];
}

function toCents(dollars: number): number {
  if (!Number.isFinite(dollars) || dollars <= 0) return 0;
  return Math.round(dollars * 100);
}

/**
 * Weighted water-filling allocation.
 *
 * 1. Sort by priority score (highest first), then oldest first.
 * 2. Offer each open request a share of the remaining fund in proportion to its score.
 * 3. If a share is more than the request needs, cap it at the requested amount and
 *    return the surplus to the pool for the next round.
 * 4. When every open share fits, distribute the remainder by largest fractional cent,
 *    with ties going to the higher-priority request.
 *
 * The result never exceeds the available fund or any request's stated need.
 */
export function buildAllocationPlan(
  availableDollars: number,
  inputs: AllocationInput[],
): AllocationPlan {
  const availableCents = toCents(availableDollars);
  const sorted = inputs
    .map((input) => ({
      id: input.id,
      requestedCents: toCents(input.amountRequested),
      score: normalizeScore(input.score),
      createdAt: input.createdAt,
    }))
    .filter((input) => input.requestedCents > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const byDate = a.createdAt.localeCompare(b.createdAt);
      if (byDate !== 0) return byDate;
      return a.id.localeCompare(b.id);
    });

  const totalRequestedCents = sorted.reduce((sum, input) => sum + input.requestedCents, 0);
  const award = new Map<string, number>(sorted.map((input) => [input.id, 0]));
  const open = new Map(sorted.map((input) => [input.id, input.requestedCents]));
  let remainingCents = Math.min(availableCents, totalRequestedCents);

  if (availableCents >= totalRequestedCents) {
    for (const input of sorted) award.set(input.id, input.requestedCents);
    remainingCents = 0;
  } else {
    remainingCents = availableCents;
    let guard = 0;

    while (remainingCents > 0 && open.size > 0 && guard < sorted.length + 2) {
      guard += 1;
      const totalWeight = sorted
        .filter((input) => open.has(input.id))
        .reduce((sum, input) => sum + input.score, 0);

      if (totalWeight <= 0) break;

      // Any request whose exact share covers its full need gets capped now.
      const capped: Array<{ id: string; need: number }> = [];
      for (const input of sorted) {
        const need = open.get(input.id);
        if (need === undefined) continue;
        const exactShare = (remainingCents * input.score) / totalWeight;
        if (exactShare >= need) capped.push({ id: input.id, need });
      }

      if (capped.length > 0) {
        for (const item of capped) {
          award.set(item.id, item.need);
          remainingCents -= item.need;
          open.delete(item.id);
        }
        continue;
      }

      // Every open share fits within its need. Use largest-remainder rounding so
      // the full remaining pool is distributed without losing or inventing cents.
      let allocatedBase = 0;
      const shares = sorted
        .filter((input) => open.has(input.id))
        .map((input) => {
          const exact = (remainingCents * input.score) / totalWeight;
          const base = Math.floor(exact);
          allocatedBase += base;
          return { id: input.id, base, fraction: exact - base };
        });

      let pennies = remainingCents - allocatedBase;
      const byRemainder = [...shares].sort((a, b) => b.fraction - a.fraction);
      for (const share of shares) award.set(share.id, share.base);
      for (let index = 0; index < byRemainder.length && pennies > 0; index += 1) {
        const id = byRemainder[index].id;
        award.set(id, (award.get(id) ?? 0) + 1);
        pennies -= 1;
      }

      remainingCents = pennies;
      break;
    }
  }

  let recommendedCents = 0;
  const rows: AllocationRow[] = sorted.map((input, index) => {
    const awardedCents = Math.min(award.get(input.id) ?? 0, input.requestedCents);
    const outcome: AllocationOutcome =
      awardedCents >= input.requestedCents
        ? "full"
        : awardedCents > 0
          ? "partial"
          : "none";
    return {
      id: input.id,
      rank: index + 1,
      score: input.score,
      weight: input.score,
      requested: input.requestedCents / 100,
      recommended: awardedCents / 100,
      outcome,
    };
  });

  recommendedCents = rows.reduce((sum, row) => sum + Math.round(row.recommended * 100), 0);
  const requestedCents = rows.reduce((sum, row) => sum + Math.round(row.requested * 100), 0);

  return {
    available: availableCents / 100,
    requested: requestedCents / 100,
    recommended: recommendedCents / 100,
    leftover: Math.max(0, availableCents - recommendedCents) / 100,
    rows,
  };
}
