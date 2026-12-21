import { useMemo, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Check,
  Cpu,
  Info,
  Minus,
  Plus,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import type {
  AidCategory,
  AppState,
  NewRequestInput,
  Urgency,
  VulnerabilityFlags,
} from "../types";
import { CATEGORIES } from "../types";
import { CATEGORY_META, FLAG_META, URGENCY_META } from "../lib/catalog";
import { classifyNeed } from "../lib/classifier";
import { scoreRequest } from "../lib/priority";
import { formatMoney, formatPercent } from "../lib/format";
import { BandLabel, ModelBars, ScoreBreakdown, ScoreDial } from "../components/Score";

const NO_FLAGS: VulnerabilityFlags = {
  noHeat: false,
  children: false,
  olderAdult: false,
  disability: false,
  medical: false,
};

const URGENCIES: Urgency[] = ["today", "week", "month"];
const MAX_AMOUNT = 1_000_000;

interface IntakeProps {
  state: AppState;
  onSubmit: (
    input: NewRequestInput,
    model: { category: AidCategory; confidence: number },
  ) => void;
}

function Intake({ state, onSubmit }: IntakeProps) {
  const [story, setStory] = useState("");
  const [alias, setAlias] = useState("");
  const [amount, setAmount] = useState("");
  const [household, setHousehold] = useState(1);
  const [urgency, setUrgency] = useState<Urgency>("today");
  const [flags, setFlags] = useState<VulnerabilityFlags>(NO_FLAGS);
  const [override, setOverride] = useState<AidCategory | null>(null);
  const [touched, setTouched] = useState(false);

  const classification = useMemo(
    () => classifyNeed(story, state.modelCorrections),
    [story, state.modelCorrections],
  );
  const hasStory = story.trim().length > 0;
  const chosenCategory = override ?? classification.category;
  const isCorrection = hasStory && chosenCategory !== classification.category;
  const categorySource: NewRequestInput["categorySource"] = isCorrection ? "user" : "model";
  const score = useMemo(
    () => scoreRequest({ urgency, householdSize: household, flags, rawText: story }),
    [urgency, household, flags, story],
  );

  const amountValue = Number(amount);
  const amountValid = Number.isFinite(amountValue) && amountValue > 0 && amountValue <= MAX_AMOUNT;
  const storyValid = story.trim().length > 0;
  const aliasValid = alias.trim().length > 0;
  const formValid = storyValid && aliasValid && amountValid;

  const handleStoryChange = (value: string) => {
    setStory(value);
    setOverride(null);
  };

  const toggleFlag = (flag: keyof VulnerabilityFlags) => {
    setFlags((current) => ({ ...current, [flag]: !current[flag] }));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);
    if (!formValid) return;

    const roundedHousehold = Math.max(1, Math.min(99, Math.round(household)));
    const input: NewRequestInput = {
      alias: alias.trim(),
      rawText: story.trim(),
      category: chosenCategory,
      categorySource,
      amountRequested: Math.round(amountValue * 100) / 100,
      householdSize: roundedHousehold,
      urgency,
      flags: { ...flags },
    };

    onSubmit(input, { category: classification.category, confidence: classification.confidence });

    setStory("");
    setAlias("");
    setAmount("");
    setHousehold(1);
    setUrgency("today");
    setFlags(NO_FLAGS);
    setOverride(null);
    setTouched(false);
  };

  return (
    <div className="page page--intake">
      <header className="page-head">
        <div>
          <p className="eyebrow">
            <span className="eyebrow__rule" aria-hidden="true" />
            Intake
          </p>
          <h1>Start with the story.</h1>
          <p className="page-head__lede">
            Write down what a neighbor needs in their own words. The model listens for a category on
            this device; the score shows its work; a person stays in charge.
          </p>
        </div>
        <div className="privacy-note">
          <ShieldCheck size={18} strokeWidth={2} aria-hidden="true" />
          <span>
            <strong>Private by design.</strong> Nothing typed here leaves this browser. Use an alias,
            not real names or case numbers.
          </span>
        </div>
      </header>

      <div className="intake-grid">
        <form className="card intake-form" onSubmit={handleSubmit} noValidate>
          <div className="form-section">
            <div className="field-head">
              <label htmlFor="story">What is happening?</label>
              <span className="counter" aria-hidden="true">
                {story.length}/1200
              </span>
            </div>
            <p className="field-hint" id="story-help">
              A few plain sentences are enough. What does the neighbor need, and why now?
            </p>
            <textarea
              id="story"
              name="story"
              rows={6}
              maxLength={1200}
              value={story}
              onChange={(event) => handleStoryChange(event.target.value)}
              placeholder="Example: The furnace stopped last night and my two kids are sleeping in coats. I need a repair or a space heater today."
              aria-describedby="story-help story-error"
              aria-invalid={touched && !storyValid}
            />
            {touched && !storyValid && (
              <p className="field-error" id="story-error">
                Add a few words about what is needed.
              </p>
            )}
          </div>

          <div className="form-row">
            <div className="field">
              <label htmlFor="alias">Name or alias</label>
              <p className="field-hint">First name, initials, or a neighborhood nickname.</p>
              <input
                id="alias"
                name="alias"
                type="text"
                autoComplete="off"
                maxLength={48}
                value={alias}
                onChange={(event) => setAlias(event.target.value)}
                placeholder="e.g. Rosa M."
                aria-invalid={touched && !aliasValid}
              />
              {touched && !aliasValid && <p className="field-error">Add a name or alias for the queue.</p>}
            </div>

            <div className="field">
              <label htmlFor="amount">How much would help?</label>
              <p className="field-hint">The amount that would solve this need, in dollars.</p>
              <div className={`money-input${touched && !amountValid ? " has-error" : ""}`}>
                <span aria-hidden="true">$</span>
                <input
                  id="amount"
                  name="amount"
                  type="number"
                  inputMode="decimal"
                  min="0.01"
                  max={MAX_AMOUNT}
                  step="0.01"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  placeholder="0"
                  aria-invalid={touched && !amountValid}
                />
              </div>
              {touched && !amountValid && (
                <p className="field-error">Enter an amount between $0.01 and $1,000,000.</p>
              )}
            </div>
          </div>

          <div className="form-row">
            <fieldset className="field field--fieldset">
              <legend>How many people at home?</legend>
              <p className="field-hint">Count everyone who shares the need, including the neighbor.</p>
              <div className="stepper">
                <button
                  type="button"
                  onClick={() => setHousehold((value) => Math.max(1, value - 1))}
                  disabled={household <= 1}
                  aria-label="Decrease household size"
                >
                  <Minus size={17} strokeWidth={2.4} aria-hidden="true" />
                </button>
                <output className="stepper__value" aria-live="polite">
                  <Users size={18} strokeWidth={2} aria-hidden="true" />
                  <strong>{household}</strong>
                  <span>{household === 1 ? "person" : "people"}</span>
                </output>
                <button
                  type="button"
                  onClick={() => setHousehold((value) => Math.min(99, value + 1))}
                  disabled={household >= 99}
                  aria-label="Increase household size"
                >
                  <Plus size={17} strokeWidth={2.4} aria-hidden="true" />
                </button>
              </div>
            </fieldset>

            <fieldset className="field field--fieldset">
              <legend>How soon is it needed?</legend>
              <p className="field-hint">Urgency is the biggest single part of the priority score.</p>
              <div className="segmented" role="group" aria-label="Urgency">
                {URGENCIES.map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={`segmented__item${urgency === value ? " is-active" : ""}`}
                    onClick={() => setUrgency(value)}
                    aria-pressed={urgency === value}
                  >
                    {URGENCY_META[value].short}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>

          <fieldset className="field field--fieldset">
            <legend>Does any of this apply?</legend>
            <p className="field-hint">
              Select all that apply. These raise priority; they are never a diagnosis or a label.
            </p>
            <div className="flag-grid">
              {(Object.keys(FLAG_META) as Array<keyof VulnerabilityFlags>).map((flag) => {
                const active = flags[flag];
                return (
                  <button
                    key={flag}
                    type="button"
                    className={`flag-toggle${active ? " is-active" : ""}`}
                    onClick={() => toggleFlag(flag)}
                    aria-pressed={active}
                  >
                    <span className="flag-toggle__box" aria-hidden="true">
                      {active && <Check size={13} strokeWidth={3} />}
                    </span>
                    <span className="flag-toggle__label">{FLAG_META[flag].label}</span>
                    <span className="flag-toggle__points">+{FLAG_META[flag].points}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="field field--fieldset">
            <legend>Which need fits best?</legend>
            <p className="field-hint">
              {hasStory ? (
                <>
                  The model suggests <strong>{CATEGORY_META[classification.category].label}</strong> at{" "}
                  {formatPercent(classification.confidence)}.{" "}
                  {isCorrection
                    ? "You chose a different category; this wording will be remembered."
                    : "Keep it, or choose another."}
                </>
              ) : (
                "Start typing above and the model will suggest a category. You always have the final say."
              )}
            </p>
            <div className="category-grid" role="group" aria-label="Need category">
              {CATEGORIES.map((category) => {
                const selected = chosenCategory === category;
                const suggested = hasStory && classification.category === category;
                return (
                  <button
                    key={category}
                    type="button"
                    className={`category-chip${selected ? " is-selected" : ""}`}
                    onClick={() => setOverride(category === classification.category ? null : category)}
                    aria-pressed={selected}
                  >
                    {CATEGORY_META[category].label}
                    {suggested && (
                      <span className="category-chip__badge">
                        <Sparkles size={11} strokeWidth={2.4} aria-hidden="true" />
                        Model
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="form-foot">
            <p className="form-foot__note">
              <Info size={15} strokeWidth={2} aria-hidden="true" />
              Logging a request does not spend any money. Nothing is awarded until you decide.
            </p>
            <button type="submit" className="button button--primary button--wide">
              Add to the queue
              <ArrowRight size={18} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </div>
        </form>

        <aside className="intake-aside" aria-label="Live model and score preview">
          <section className="preview-card preview-card--model" aria-labelledby="model-preview-title">
            <div className="preview-card__head">
              <span className="preview-card__icon" aria-hidden="true">
                <Cpu size={19} strokeWidth={2} />
              </span>
              <div>
                <h2 id="model-preview-title">What the model hears</h2>
                <p>Multinomial Naive Bayes · on-device</p>
              </div>
              <span className="on-device-badge">No network</span>
            </div>

            {hasStory ? (
              <>
                <div className="model-result" aria-live="polite">
                  <div>
                    <span className="model-result__label">Suggested category</span>
                    <strong className="model-result__category">
                      {CATEGORY_META[classification.category].label}
                    </strong>
                    <p>{CATEGORY_META[classification.category].description}</p>
                  </div>
                  <div className="model-result__confidence">
                    <strong>{formatPercent(classification.confidence)}</strong>
                    <span>confidence</span>
                  </div>
                </div>
                <ModelBars scores={classification.scores} predicted={classification.category} />
                <p className="preview-card__foot">
                  {isCorrection
                    ? `You corrected the model to ${CATEGORY_META[chosenCategory].label}. The correction is applied to similar wording in future requests.`
                    : "The model reads word frequencies from a small set of labeled examples and the corrections you make. It never sends your story anywhere."}
                </p>
              </>
            ) : (
              <div className="preview-placeholder">
                <div className="preview-placeholder__pulse" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                  <span />
                </div>
                <h3>Listening for the first word.</h3>
                <p>
                  Type a story on the left. The model will show its best guess, its confidence, and the
                  words it noticed.
                </p>
              </div>
            )}
          </section>

          <section className="preview-card preview-card--score" aria-labelledby="score-preview-title">
            <div className="preview-card__head">
              <div>
                <h2 id="score-preview-title">How need adds up</h2>
                <p>Every point is visible. Category never changes the score.</p>
              </div>
            </div>
            <div className="score-summary">
              <ScoreDial score={score} size="md" />
              <div className="score-summary__copy">
                <BandLabel score={score} />
                <p>
                  {score.total >= 65
                    ? "This request carries several layered pressures. Review it early."
                    : score.total >= 50
                      ? "This request has meaningful urgency or added risk."
                      : "This request is steady enough for the standard queue."}
                </p>
              </div>
            </div>
            <ScoreBreakdown score={score} />
            {amountValid && (
              <p className="score-preview-note">
                If entered as written, the request would ask for{" "}
                <strong>{formatMoney(Math.min(amountValue, MAX_AMOUNT))}</strong>.
              </p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

export default Intake;
