# Warmfront — Devpost submission copy

## Tagline

Winter aid, allocated fairly.

## Elevator pitch (short)

Warmfront helps a winter mutual-aid fund hear every request, show exactly why someone is prioritized, divide a limited pool with a rule anyone can check, and keep a human in charge of every dollar.

## Category / theme

Choose **Social Impact & Public Innovation** as the primary category if Devpost asks; the project also fits **Artificial Intelligence & Machine Learning** and **Financial Technology & Economics**.

## Built with

React, TypeScript, Vite, Vitest, CSS, Multinomial Naive Bayes, localStorage, Lucide React, Orbitron, Manrope, GitHub Pages

## Links

- Live demo: https://vedantps-fr.github.io/warmfront/
- Source code: https://github.com/vedantps-fr/warmfront
- Demo video: not submitted

## Detailed description

### Inspiration

Small mutual-aid funds — a neighborhood pot, a student group, a place of worship, a tenant association — collect winter requests in messages and spreadsheets. The same story gets retold to three volunteers, the loudest request wins, and nobody can explain a week later why one household received help and another did not. The volunteers are not short on care; they are short on a shared, visible rule. Existing case-management tools are built for institutions, run in the cloud, and ask volunteers to upload personal data they should never have to hold.

Warmfront started from a simple question: what if a volunteer could sit at a kitchen table with a laptop, listen to a neighbor's story, and show that neighbor — and everyone else in the fund — exactly how the decision was made?

### What it does

Warmfront is a privacy-first winter aid allocator that runs entirely in the browser. It has five connected surfaces:

1. **Overview** — a live fund snapshot showing what is committed, what is available, and the first requests the rule would prioritize.
2. **Intake** — a volunteer records a request using an alias and the neighbor's own words. A small Multinomial Naive Bayes classifier suggests one of seven need categories (heating, food, medicine, housing, winter clothing, transport, other essentials) completely on-device, shows its confidence and top alternatives, and lets the reviewer correct it. Corrections are stored locally and weighted in future predictions. At the same time, a transparent 0–100 priority score is built live from five published parts: equal baseline (22), urgency (up to 30), vulnerability flags (up to 28), household size (up to 12), and request detail (up to 8). Category never changes the score.
3. **Review queue** — every story is readable in full, sorted by priority or recency and filterable by status. Any card can expand **See the math** to show every point in its score. A reviewer opens a decision dialog to approve in full, award part of it, or decline it with a note. The rule never signs off on its own; a person can accept, override, or change any decision later.
4. **Allocate** — the open queue becomes a recommended split using weighted water-filling. Open requests receive a share of the available pool in proportion to their priority score. When a share exceeds what a neighbor asked for, the award is capped at the need and the surplus returns to the pool for the next round. This repeats until the pool or the open requests run out. Cents are distributed by largest fractional remainder, with ties going to the higher-priority request, so every plan reconciles to the penny. A human must still press **Approve this plan** to commit it.
5. **Ledger & data** — an append-only trail of fund changes, intakes, decisions, and committed plans, each with a time, amount, and plain-language detail. It also shows spend by need category and lets the reviewer adjust the fund, export a JSON backup, reload the demo fund, or clear all local data.

### Transparent math

**Priority score (0–100):** baseline +22; urgency +30 today, +18 this week, +8 this month; vulnerability +10 no heat at home, +8 urgent medical need, +5 each for young children, older adult, or disability/mobility need, capped at +28; household size +2 per additional person, capped at +12; request detail +4 for 40+ characters or +8 for 120+ characters. Bands: Critical 80+, High 65–79, Medium 50–64, Steady below 50.

**Allocation:** weighted water-filling with cap-and-recycle and largest-remainder cent rounding. The plan never exceeds the pool and never awards more than a request's stated need.

### Why it is different

- **Local by architecture, not by promise.** There is no backend, no account system, no API key, no runtime network request, and no analytics. The classifier, the fund, the learned corrections, and the ledger all live in the reviewer's browser storage.
- **Explainable AI with a narrow job.** The model only suggests a category; it never sets priority and never approves a request. A reviewer sees the prediction and the alternatives, and can teach the model with corrections. Category is deliberately excluded from the score.
- **A rule, not a ranking.** Weighted water-filling lets every open request share in the pool, caps awards at need, and recycles surplus instead of exhausting the fund on the top few requests. The result is reproducible by hand.
- **A receipt for the room.** Every action lands in the ledger with an amount and a timestamp, so a treasurer can read out loud where the money went.

### How it was built

The app uses React 19, TypeScript, and Vite, with hand-written CSS and a custom design system (Orbitron display type, Manrope interface copy, warm cream/spruce/ember palette). Core logic is split into pure, tested modules: `classifier.ts` (tokenizer and Naive Bayes model), `priority.ts` (score composition and bands), `allocation.ts` (weighted water-filling and cent remainder), and `state.ts` (local persistence, mutations, decisions, audit entries). There are 27 Vitest unit tests covering exact funding, partial funding, cap-and-recycle rounds, cent reconciliation, zero-dollar pools, tie-breaking, score parts, classifier corrections, decision changes, and state persistence.

Third-party contributions: open-source libraries React, Vite, Vitest, Lucide icons, and Fontsource-bundled Orbitron and Manrope fonts. AI coding tools were used to assist implementation and documentation; the concept, requirements, design direction, and final review were directed by the solo participant.

### Challenges

- Designing an allocation rule that is fair, easy to explain, never overspends, never exceeds a request, and still reconciles cents. The answer was weighted water-filling with cap-and-recycle, then largest fractional remainder for the final cents.
- Keeping the classifier honest and small enough to run instantly with no network. A seeded Naive Bayes model with reviewer corrections was the right size; it is a decision aid, not an oracle.
- Making every number legible. The score breakdown, model alternatives, allocation bars, cap rounds, and ledger all had to say what they were doing without requiring a statistics background.

### Real-world relevance and next steps

Warmfront is usable today by a single volunteer or treasurer on one laptop, with exported backups as the handoff. Natural next steps would be encrypted multi-device sync, a printable decision sheet for in-person fund meetings, a second currency or locale, and a way to import a spreadsheet of older requests while still keeping data local by default. It does not verify eligibility, identity, or payments; those remain human and community responsibilities.

## Team

Solo participant: Vedant.
