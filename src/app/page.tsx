"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  BRANDS,
  SAMPLE_CHARTS,
  findClosestSizes,
  type BrandChart,
  type Category,
  type FitPreference,
  type Gender,
} from "@/lib/size-data";

type Feedback = "too tight" | "perfect" | "too loose";

export default function Home() {
  const [gender, setGender] = useState<Gender>("women");
  const [category, setCategory] = useState<Category>("Tops");
  const [method, setMethod] = useState<"known" | "measurements">("known");
  const [knownBrand, setKnownBrand] = useState("Zara");
  const [knownSize, setKnownSize] = useState("M");
  const [targetBrand, setTargetBrand] = useState("H&M");
  const [unit, setUnit] = useState<"cm" | "in">("cm");
  const [chestInput, setChestInput] = useState("");
  const [waistInput, setWaistInput] = useState("");
  const [fit, setFit] = useState<FitPreference>("regular");
  const [step, setStep] = useState(0);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [feedbackSaved, setFeedbackSaved] = useState(false);
  const [feedbackError, setFeedbackError] = useState("");
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [brands, setBrands] = useState(BRANDS);
  const [charts, setCharts] = useState<BrandChart[]>(SAMPLE_CHARTS);
  const [chartsReady, setChartsReady] = useState(false);
  const [chartsError, setChartsError] = useState(false);
  const [sampleData, setSampleData] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/api/charts", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load size charts.");
        return response.json() as Promise<{ brands: string[]; charts: BrandChart[]; sample: boolean }>;
      })
      .then((data) => {
        if (!active) return;
        setBrands(data.brands);
        setCharts(data.charts);
        setSampleData(data.sample);
        if (data.brands.length) {
          setKnownBrand((current) => data.brands.includes(current) ? current : data.brands[0]);
          setTargetBrand((current) => data.brands.includes(current) ? current : data.brands[0]);
        }
      })
      .catch(() => {
        if (active) {
          setCharts([]);
          setBrands([]);
          setChartsError(true);
        }
      })
      .finally(() => {
        if (active) setChartsReady(true);
      });
    return () => { active = false; };
  }, []);

  const chartFor = (brand: string, selectedGender: Gender, selectedCategory: Category) => charts.find(
    (chart) => chart.brand === brand && chart.gender === selectedGender && chart.category === selectedCategory,
  );
  const knownChart = chartFor(knownBrand, gender, category);
  const sourceSize = knownChart?.sizes.find((size) => size.size === knownSize);
  const targetChart = chartFor(targetBrand, gender, category);
  const measurements = method === "known"
    ? sourceSize
      ? {
          chest: (sourceSize.chestMin + sourceSize.chestMax) / 2,
          waist: (sourceSize.waistMin + sourceSize.waistMax) / 2,
        }
      : undefined
    : (() => {
        const chest = Number(chestInput);
        const waist = Number(waistInput);
        if (!chestInput || !waistInput || !Number.isFinite(chest) || !Number.isFinite(waist) || chest <= 0 || waist <= 0) return undefined;
        const toCentimetres = unit === "in" ? 2.54 : 1;
        return { chest: chest * toCentimetres, waist: waist * toCentimetres };
      })();
  const suggestion = measurements && targetChart
    ? findClosestSizes(targetChart.sizes, measurements.chest, measurements.waist)
    : undefined;
  let selectedSize = suggestion?.primary;
  if (targetChart && selectedSize) {
    if (suggestion?.isBetween && suggestion.alternative) {
      if (fit === "loose") selectedSize = suggestion.alternative;
    } else {
      const index = targetChart.sizes.findIndex((size) => size.size === selectedSize?.size);
      const offset = fit === "slim" ? -1 : fit === "loose" ? 1 : 0;
      selectedSize = targetChart.sizes[Math.max(0, Math.min(index + offset, targetChart.sizes.length - 1))];
    }
  }

  function updateGender(value: Gender) {
    setGender(value);
    setKnownSize(chartFor(knownBrand, value, category)?.sizes[2]?.size ?? "M");
  }

  function saveFeedback(value: Feedback) {
    setFeedback(value);
    setFeedbackError("");
    try {
      const saved = JSON.parse(localStorage.getItem("fitmatch-feedback") ?? "[]") as Array<{ feedback: Feedback; date: string }>;
      localStorage.setItem("fitmatch-feedback", JSON.stringify([...saved, { feedback: value, date: new Date().toISOString() }]));
      setFeedbackSaved(true);
    } catch {
      setFeedbackSaved(false);
      setFeedbackError("We couldn’t save your feedback in this browser. Please try again.");
    }
  }

  function clearSavedFeedback() {
    try {
      localStorage.removeItem("fitmatch-feedback");
      setFeedback(null);
      setFeedbackSaved(false);
      setFeedbackError("");
      setShowPrivacy(false);
    } catch {
      setFeedbackError("We couldn’t delete saved feedback in this browser.");
    }
  }

  const inputMeasurement = (value: number | undefined) => {
    if (value === undefined) return "";
    return Math.round(unit === "in" ? value / 2.54 : value).toString();
  };
  const canContinue = chartsReady && !chartsError && Boolean(targetChart?.sizes.length && !targetChart.incomplete) &&
    (method === "known" ? Boolean(sourceSize) : Boolean(measurements));

  return (
    <main className="site-shell">
      <header className="topbar">
        <Link className="wordmark" href="/" aria-label="FitMatch home"><span className="wordmark-icon">f.</span><span>fitmatch<span className="wordmark-dot">.</span></span></Link>
        <div className="topbar-note"><span className="status-dot" /> A better fit, less guesswork</div>
        <button className="text-button privacy-link" onClick={() => setShowPrivacy(true)}>Your data <span aria-hidden="true">↗</span></button>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow"><span className="eyebrow-mark">✳</span> THE SIZE, WITHOUT THE GUESSING</p>
          <h1>One you love.<br /><span>Everywhere.</span></h1>
          <p className="hero-description">Find your size across brands, so the only surprise is how good it fits.</p>
          <div className="hero-proof"><span className="proof-icon">↗</span><span>Free to use</span><i /> <span>No account needed</span></div>
        </div>
        <div className="hero-art" role="img" aria-label="Illustration of colorful clothing and a size tag">
          <div className="art-sun" /><div className="art-stitch" />
          <div className="hanger hanger-one"><div className="hanger-neck" /><div className="hanger-body" /><div className="shirt shirt-one" /></div>
          <div className="hanger hanger-two"><div className="hanger-neck" /><div className="hanger-body" /><div className="shirt shirt-two" /></div>
          <div className="size-tag"><span>YOUR SIZE</span><strong>M</strong><small>and then some.</small></div>
          <span className="art-sparkle sparkle-one">✳</span><span className="art-sparkle sparkle-two">✦</span>
        </div>
      </section>

      <section className="matcher" id="matcher">
        <div className="matcher-heading"><div><p className="eyebrow">YOUR FIT FINDER</p><h2>Let’s find your fit.</h2></div><span className="time-chip">◷ &nbsp;Takes about 1 min</span></div>
        <nav className="stepper" aria-label="Progress">
          {["Your details", "Your result"].map((label, index) => <div key={label} className={`step-pill ${step === index ? "is-active" : ""} ${step > index ? "is-complete" : ""}`}><span className="step-number">{step > index ? "✓" : index + 1}</span><span>{label}</span></div>)}
        </nav>

        {step < 2 ? (
          <div className="form-panel">
            {step === 0 ? (
              <>
                <div className="field-group">
                  <label className="field-label">I’m shopping for</label>
                  <div className="choice-row">
                    {(["women", "men"] as const).map((value) => <button key={value} className={`choice-card ${gender === value ? "selected" : ""}`} onClick={() => updateGender(value)} aria-pressed={gender === value}><span className="choice-emoji">{value === "women" ? "✿" : "✳"}</span><span>{value === "women" ? "Women" : "Men"}</span><span className="choice-check">{gender === value ? "✓" : ""}</span></button>)}
                  </div>
                </div>
                <div className="field-group">
                  <label className="field-label">What are you shopping for?</label>
                  <div className="category-row">
                    {(["T-shirts", "Tops"] as const).map((value) => <button key={value} className={`category-chip ${category === value ? "selected" : ""}`} onClick={() => { setCategory(value); setKnownSize(chartFor(knownBrand, gender, value)?.sizes[2]?.size ?? "M"); }}>{value}</button>)}
                  </div>
                </div>
                <div className="field-group">
                  <div className="field-label-row"><span className="field-label">How should we find your size?</span><span className="optional-note">Choose one</span></div>
                  <div className="method-tabs">
                    <button className={`method-tab ${method === "known" ? "selected" : ""}`} onClick={() => setMethod("known")} aria-pressed={method === "known"}><span className="method-icon">⌑</span><span><strong>I know a size that fits</strong><small>Use a brand and size you already wear</small></span><span className="radio-dot" /></button>
                    <button className={`method-tab ${method === "measurements" ? "selected" : ""}`} onClick={() => setMethod("measurements")} aria-pressed={method === "measurements"}><span className="method-icon">⌁</span><span><strong>I have my measurements</strong><small>Chest and waist are all we need</small></span><span className="radio-dot" /></button>
                  </div>
                </div>
                <div className="form-divider" />
                {method === "known" ? (
                  <div className="input-grid">
                    <label className="select-field"><span className="field-label">Brand that fits you</span><select value={knownBrand} onChange={(event) => { setKnownBrand(event.target.value); setKnownSize(chartFor(event.target.value, gender, category)?.sizes[2]?.size ?? "M"); }}>{brands.map((brand) => <option key={brand}>{brand}</option>)}</select></label>
                    <label className="select-field"><span className="field-label">Your usual size</span><select value={knownSize} onChange={(event) => setKnownSize(event.target.value)}>{knownChart?.sizes.map((size) => <option key={size.size}>{size.size}</option>)}</select></label>
                  </div>
                ) : (
                  <>
                    <div className="unit-toggle"><span className="field-label">Your measurements</span><div className="toggle"><button className={unit === "cm" ? "active" : ""} onClick={() => setUnit("cm")}>cm</button><button className={unit === "in" ? "active" : ""} onClick={() => setUnit("in")}>in</button></div></div>
                    <div className="input-grid">
                      <label className="select-field"><span className="field-label">Chest <span className="help-dot" title="Measure around the fullest part of your chest">?</span></span><div className="measurement-input"><input inputMode="decimal" type="number" min="1" placeholder={unit === "cm" ? "e.g. 92" : "e.g. 36"} value={chestInput} onChange={(event) => setChestInput(event.target.value)} /><span>{unit}</span></div></label>
                      <label className="select-field"><span className="field-label">Waist <span className="help-dot" title="Measure around your natural waist">?</span></span><div className="measurement-input"><input inputMode="decimal" type="number" min="1" placeholder={unit === "cm" ? "e.g. 76" : "e.g. 30"} value={waistInput} onChange={(event) => setWaistInput(event.target.value)} /><span>{unit}</span></div></label>
                    </div>
                  </>
                )}
                <div className="form-divider" />
                <div className="field-group target-field"><label className="field-label" htmlFor="target-brand">I want to shop at</label><select id="target-brand" value={targetBrand} onChange={(event) => setTargetBrand(event.target.value)}>{brands.map((brand) => <option key={brand}>{brand}</option>)}</select></div>
                {chartsError && <p className="inline-hint">We couldn’t load size data. Please refresh before using FitMatch.</p>}
                {chartsReady && !chartsError && !targetChart && <p className="inline-hint">There isn’t a size chart for this brand and category yet. We won’t guess.</p>}
                {!canContinue && method === "measurements" && <p className="inline-hint">Add your chest and waist to continue.</p>}
                <div className="form-footer"><span className="privacy-caption"><span>♧</span> Your measurements stay on this device.</span><button className="primary-button" disabled={!canContinue} onClick={() => setStep(1)}>Find my size <span aria-hidden="true">→</span></button></div>
              </>
            ) : (
              <>
                <div className="result-layout">
                  <div className="result-main">
                    <div className="result-topline"><span className="result-star">✳</span><span>YOUR FIT, FOUND</span>{sampleData && <span className="sample-pill">SAMPLE</span>}</div>
                    {!targetChart ? <div className="missing-chart"><h3>No size chart yet</h3><p>We don’t have size data for {targetBrand} in this category. We won’t guess. Try another brand or check back later.</p></div> : targetChart.incomplete || !targetChart.sizes.length ? <div className="missing-chart"><h3>Size data is incomplete</h3><p>Some required chest or waist measurements are missing for {targetBrand}. We won’t make a recommendation until the chart is complete.</p></div> : selectedSize ? (
                      <>
                        <h3>Try <span className="brand-highlight">{targetBrand}</span> in</h3>
                        <div className="size-display">{selectedSize.size}<span className="size-period">.</span></div>
                        {suggestion?.isBetween && suggestion.alternative && <div className="between-callout">You’re between <strong>{suggestion.primary?.size}</strong> and <strong>{suggestion.alternative.size}</strong>. For a slim fit, try {suggestion.primary?.size}; for more room, try {suggestion.alternative.size}.</div>}
                        <p className="reason-text">{method === "known" ? <>We used the middle of your {knownBrand} {knownSize} sample range to compare against {targetBrand}’s size chart.</> : <>Your {inputMeasurement(measurements?.chest)} {unit} chest and {inputMeasurement(measurements?.waist)} {unit} waist are closest to this size’s sample range.</>}{fit !== "regular" && ` We adjusted for a ${fit} fit.`}</p>
                        <div className="fit-select"><div className="fit-select-heading"><span className="field-label">How do you like your fit?</span><span className="optional-note">You can change this</span></div><div className="fit-options">{(["slim", "regular", "loose"] as const).map((value) => <button key={value} className={fit === value ? "active" : ""} onClick={() => setFit(value)}>{value === "slim" ? "↘" : value === "loose" ? "↗" : "↔"} &nbsp;{value}</button>)}</div></div>
                        <div className="feedback-box"><div><strong>Did it fit?</strong><span>Help us make your next match even better.</span></div><div className="feedback-options">{(["too tight", "perfect", "too loose"] as const).map((value) => <button key={value} className={feedback === value ? "active" : ""} onClick={() => saveFeedback(value)}>{value === "too tight" ? "↓" : value === "too loose" ? "↑" : "✓"} &nbsp;{value}</button>)}</div>{feedbackSaved && <p className="feedback-thanks" role="status">Thanks! Your feedback is saved on this device.</p>}{feedbackError && <p className="inline-hint" role="alert">{feedbackError}</p>}</div>
                      </>
                    ) : <div className="missing-chart"><h3>We need more to go on</h3><p>Choose a known size or enter both measurements to get a match.</p></div>}
                    <button className="text-button edit-link" onClick={() => setStep(0)}>← &nbsp;Change my details</button>
                  </div>
                  <aside className="result-side">
                    <div className="side-illustration"><div className="side-circle" /><span className="side-star">✳</span><div className="side-tag"><span>SIZE</span><strong>{selectedSize?.size ?? "—"}</strong></div></div>
                    <div className="chart-card"><span className="chart-icon">▤</span><div><strong>Where this comes from</strong><p>{targetBrand} · {gender === "women" ? "Women’s" : "Men’s"} {category}<br /><span>{sampleData ? "Sample chart · Not brand-verified" : "FitMatch size chart"}</span></p>{!sampleData && targetChart?.sourceLink && <a className="source-link" href={targetChart.sourceLink} target="_blank" rel="noopener noreferrer">Open chart source ↗</a>}</div></div>
                    {sampleData && <div className="sample-warning"><span>ⓘ</span><p>This is sample sizing data for demonstration. Always check the brand’s own chart before ordering.</p></div>}
                    <button className="start-over" onClick={() => { setStep(0); setFeedback(null); setFeedbackSaved(false); }}>Start over <span aria-hidden="true">→</span></button>
                  </aside>
                </div>
              </>
            )}
          </div>
        ) : null}
      </section>

      <footer className="site-footer"><span>fitmatch<span className="wordmark-dot">.</span> &nbsp;Finding your fit, one brand at a time.</span><span>Made for fewer returns <span className="footer-heart">♥</span></span><Link className="admin-link" href="/admin">Admin</Link></footer>

      {showPrivacy && <div className="modal-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) setShowPrivacy(false); }}><section className="privacy-modal" role="dialog" aria-modal="true" aria-labelledby="privacy-title"><button className="modal-close" aria-label="Close" onClick={() => setShowPrivacy(false)}>×</button><span className="modal-icon">♧</span><h2 id="privacy-title">Your measurements are yours.</h2><p>FitMatch doesn’t create an account or send your body measurements anywhere. They’re used only in this page to find a size.</p><p>If you gave fit feedback, it’s saved in this browser to help you see how the demo works.</p><button className="clear-data-button" onClick={clearSavedFeedback}>Delete saved feedback</button><button className="modal-done" onClick={() => setShowPrivacy(false)}>Got it</button></section></div>}
    </main>
  );
}
