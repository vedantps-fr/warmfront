# Warmfront

**Winter aid, allocated fairly.** A transparent winter mutual-aid fund allocator with an on-device intake model, plain-language priority scoring, weighted water-filling, human decisions, and an append-only audit ledger.

Built for **Dev Winter of Creativity 2026** by **Vedant** (solo).

**Live demo:** https://vedantps-fr.github.io/warmfront/

## Screenshots

| Overview | Intake and on-device model |
| --- | --- |
| ![Overview](./docs/screenshots/01-overview.png) | ![Intake](./docs/screenshots/02-intake-on-device-model.png) |

| Allocation plan | Ledger and spend |
| --- | --- |
| ![Allocation](./docs/screenshots/04-allocation-plan.png) | ![Ledger](./docs/screenshots/05-ledger-and-spend.png) |

## The problem

Small mutual-aid funds — a mosque collection, a tenant group, a neighborhood pot — collect winter requests in messages and spreadsheets. The same story gets retold three times, the loudest request wins, and nobody can explain afterwards why one household got help and another did not. Existing case-management tools are heavy, cloud-based, and ask for personal data that a volunteer should never have to hold.

## What Warmfront does

1. **Intake, privately.** A volunteer writes a neighbor's story in their own words (alias only). A Multinomial Naive Bayes classifier suggests one of seven need categories — heating, food, medicine, housing, winter clothing, transport, other — entirely in the browser. The model shows its confidence and top categories, and the reviewer can override it. Each override is remembered locally and re-weights future predictions.
2. **Visible priority.** Every request gets a 0–100 score from five published parts: an equal baseline, urgency, vulnerability flags, household size, and detail. Every point is shown beside the request and the category never changes the score.
3. **A rule anyone can check.** Allocation uses weighted water-filling. Open requests receive a share of the available pool in proportion to their priority score. If a share is more than a neighbor asked for, it is capped at the request and the surplus returns to the pool for the next request. This repeats until the pool or the open requests run out. Cents are rounded by largest remainder so the totals reconcile to the penny.
4. **People decide.** Nothing is final until a reviewer approves a request in full, awards part of it, or declines it with a note. The reviewer can accept or ignore the rule's recommendation, change any decision later, and the plan itself still needs a human to commit it.
5. **A receipt for every dollar.** Fund changes, intakes, decisions, and committed plans are recorded in the ledger with a time, an amount, and plain-language detail. The ledger also shows spend by category, supports a JSON backup export, and can be reset or reloaded with the built-in demo fund.

## How the numbers work

### Priority score (0–100)

| Part | Max | How it is earned |
| --- | --- | --- |
| Equal baseline | 22 | Every request starts with the same weight. |
| Urgency | 30 | Needed today +30, this week +18, this month +8. |
| Vulnerability | 28 | No heat +10, urgent medical +8, young children +5, older adult +5, disability or mobility +5. |
| Household size | 12 | More people sharing one need adds up to +12. |
| Request detail | 8 | A more detailed story adds up to +8, so thin one-line requests are not over-weighted. |

Bands: **Critical** 80+, **High** 65–79, **Medium** 50–64, **Steady** below 50.

The full breakdown is rendered in the intake preview and in each queue card, so anyone can recompute a score by hand.

### Allocation

For a pool `P` and an open request `i` with score `s_i` and remaining need `n_i`:

1. Sort requests by score, then oldest first.
2. While the pool and open requests remain, offer each open request a share proportional to its score: `pool * s_i / sum(scores of open requests)`.
3. Cap each offer at its remaining need. Any surplus goes back to the pool and the next round repeats on the requests that still have unmet need.
4. When every open share fits, distribute leftover cents by largest fractional remainder, with ties going to the higher-priority request.

The plan never exceeds the available pool and never awards more than a request's stated need. Unit tests cover exact funding, partial funding, cap-and-recycle rounds, cent reconciliation, zero-dollar pools, and tie-breaking.

## Privacy and architecture

- **No backend, no accounts, no API keys, no analytics, no network calls at runtime.** The classifier is trained in the browser from a small seeded set of labeled examples plus the reviewer's local corrections.
- All fund data, the learned model, and the ledger live in `localStorage` on the reviewer's device.
- The only image assets are inline SVG; fonts are bundled through `@fontsource-variable`, so the app works offline once loaded.
- Built with React 19, TypeScript, Vite, and Vitest. Styling is hand-written CSS with Orbitron for display type and Manrope for interface copy.

This makes Warmfront a practical fit for a volunteer with a laptop at a kitchen table: there is nothing to deploy, nothing to log into, and nothing to leak.

## Try it locally

```bash
npm install
npm run dev
```

Open the URL Vite prints (by default `http://127.0.0.1:5173`). On first visit the app starts with a demo fund of **$2,400** and six pending requests totaling **$3,040** so every screen has something to show. Clear all data from **Ledger & data** to start with an empty fund and your own requests.

```bash
npm test        # 27 unit tests across classifier, priority, allocation and state
npm run build   # type-check and production build
npm run preview # serve the production build
```

## A five-minute tour for judges

1. **Overview** — the live fund snapshot and the first three requests the rule would prioritize.
2. **Intake** — type a story such as "The furnace stopped and my two kids are sleeping in coats; I need a repair today." Watch the on-device category and confidence update, switch the category once to see a correction, and add the request to the queue.
3. **Queue** — open **See the math** on any card to see every point of its score. Choose **Decide** to approve in full, award a partial amount, or decline with a note.
4. **Allocate** — read the recommended split, then **Approve this plan** to commit it. Each open request becomes a recorded decision.
5. **Ledger & data** — see the audit trail and spend by category, export a backup, or reload the demo fund.

## Project map

```text
src/
  lib/
    classifier.ts   Naive Bayes tokenizer, model, correction weighting
    priority.ts     Deterministic 0–100 priority score
    allocation.ts   Weighted water-filling with cap-and-recycle and cent remainder
    state.ts        Local state, mutations, decisions, audit entries, persistence
  pages/            Overview, Intake, Queue, Allocation, Ledger
  components/       Header, Modal, Score
  styles/           Design tokens, page styles, responsive rules
  types.ts          Shared domain types
```

## Honest limits

- Warmfront does not verify eligibility, identity, or payments. It is a decision aid and record-keeper for a fund that already trusts its reviewers.
- The classifier is a small, explainable seed model, not a large language model. Corrections train it in the current browser only and are not shared across devices.
- Data lives in one browser profile. Export backups if more than one reviewer needs the ledger.
- Amounts are shown with `$` as the demo currency and are stored to the cent.

## License

MIT — see `LICENSE`.
