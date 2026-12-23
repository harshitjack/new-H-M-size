"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";

type Brand = { id: string; name: string };
type ChartRow = {
  id: string;
  brand_id: string;
  brand: string;
  category: "T-shirts" | "Tops";
  gender: "men" | "women";
  size: string;
  chest_min: number | null;
  chest_max: number | null;
  waist_min: number | null;
  waist_max: number | null;
  source_link: string | null;
  last_updated: string;
};
type ChartForm = {
  brand_id: string;
  category: "T-shirts" | "Tops";
  gender: "men" | "women";
  size: string;
  chest_min: string;
  chest_max: string;
  waist_min: string;
  waist_max: string;
  source_link: string;
  last_updated: string;
};

const emptyForm = (): ChartForm => ({
  brand_id: "",
  category: "T-shirts",
  gender: "women",
  size: "",
  chest_min: "",
  chest_max: "",
  waist_min: "",
  waist_max: "",
  source_link: "",
  last_updated: "",
});

async function responseJson<T>(response: Response): Promise<T> {
  const result = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(result.error ?? "Something went wrong.");
  return result;
}

export default function AdminPage() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [brands, setBrands] = useState<Brand[]>([]);
  const [charts, setCharts] = useState<ChartRow[]>([]);
  const [brandName, setBrandName] = useState("");
  const [form, setForm] = useState<ChartForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadData() {
    const [brandResponse, chartResponse] = await Promise.all([
      fetch("/api/admin/brands", { cache: "no-store" }),
      fetch("/api/admin/charts", { cache: "no-store" }),
    ]);
    const brandData = await responseJson<{ brands: Brand[] }>(brandResponse);
    const chartData = await responseJson<{ charts: ChartRow[] }>(chartResponse);
    setBrands(brandData.brands);
    setCharts(chartData.charts);
    setForm((current) => ({ ...current, brand_id: current.brand_id || brandData.brands[0]?.id || "" }));
  }

  useEffect(() => {
    fetch("/api/admin/session", { cache: "no-store" })
      .then((response) => responseJson<{ authenticated: boolean }>(response))
      .then(async (result) => {
        setAuthenticated(result.authenticated);
        if (result.authenticated) await loadData();
      })
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Could not check the admin session."))
      .finally(() => setChecking(false));
  }, []);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    try {
      await responseJson(await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      }));
      setPassword("");
      setAuthenticated(true);
      await loadData();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    setBusy(true);
    try {
      await responseJson(await fetch("/api/admin/session", { method: "DELETE" }));
      setAuthenticated(false);
      setBrands([]);
      setCharts([]);
      setMessage("You have signed out.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not sign out.");
    } finally {
      setBusy(false);
    }
  }

  async function addBrand(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await responseJson(await fetch("/api/admin/brands", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: brandName }),
      }));
      setBrandName("");
      await loadData();
      setMessage("Brand added.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not add brand.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteBrand(brand: Brand) {
    if (!window.confirm(`Delete ${brand.name} and all of its size-chart rows?`)) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await responseJson(await fetch("/api/admin/brands", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: brand.id }),
      }));
      await loadData();
      setMessage(`${brand.name} and its chart rows were deleted.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not delete brand.");
    } finally {
      setBusy(false);
    }
  }

  async function editBrand(brand: Brand) {
    const name = window.prompt("Edit brand name", brand.name)?.trim();
    if (!name || name === brand.name) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await responseJson(await fetch("/api/admin/brands", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: brand.id, name }),
      }));
      await loadData();
      setMessage("Brand updated.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update brand.");
    } finally {
      setBusy(false);
    }
  }

  function editChart(chart: ChartRow) {
    setEditingId(chart.id);
    setForm({
      brand_id: chart.brand_id,
      category: chart.category,
      gender: chart.gender,
      size: chart.size,
      chest_min: chart.chest_min?.toString() ?? "",
      chest_max: chart.chest_max?.toString() ?? "",
      waist_min: chart.waist_min?.toString() ?? "",
      waist_max: chart.waist_max?.toString() ?? "",
      source_link: chart.source_link ?? "",
      last_updated: chart.last_updated,
    });
    document.getElementById("chart-editor")?.scrollIntoView({ behavior: "smooth" });
  }

  async function saveChart(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await responseJson(await fetch("/api/admin/charts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      }));
      setForm({ ...emptyForm(), brand_id: form.brand_id });
      setEditingId(null);
      await loadData();
      setMessage("Size chart row saved.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save this chart row.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteChart(chart: ChartRow) {
    if (!window.confirm(`Delete ${chart.brand} ${chart.gender} ${chart.category} size ${chart.size}?`)) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await responseJson(await fetch("/api/admin/charts", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: chart.id }),
      }));
      await loadData();
      setMessage("Size chart row deleted.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not delete this size.");
    } finally {
      setBusy(false);
    }
  }

  async function importCsv(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!csvFile) {
      setError("Choose a CSV file first.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const body = new FormData();
      body.set("file", csvFile);
      const result = await responseJson<{ imported: number }>(await fetch("/api/admin/import", { method: "POST", body }));
      setCsvFile(null);
      const input = document.getElementById("csv-upload") as HTMLInputElement | null;
      if (input) input.value = "";
      await loadData();
      setMessage(`Imported ${result.imported} size-chart row${result.imported === 1 ? "" : "s"}.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not import this CSV.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="admin-shell">
      <header className="admin-header"><Link className="wordmark" href="/"><span className="wordmark-icon">f.</span><span>fitmatch<span className="wordmark-dot">.</span></span></Link><Link href="/" className="admin-back">← Back to shopper view</Link></header>
      <section className="admin-intro"><p className="eyebrow">FITMATCH ADMIN</p><h1>Size charts, made manageable.</h1><p>Only add real measurements you can verify. Incomplete charts won’t be used to recommend a size.</p></section>
      {error && <p className="admin-alert error" role="alert">{error}</p>}
      {message && <p className="admin-alert success" role="status">{message}</p>}
      {checking ? <p className="admin-state">Checking your sign-in…</p> : !authenticated ? (
        <form className="admin-login" onSubmit={handleLogin}>
          <div className="admin-login-icon">⌑</div><h2>Admin sign in</h2><p>Sign in with the admin password configured for this project.</p>
          <label className="admin-label" htmlFor="admin-password">Password</label><input id="admin-password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
          <button className="admin-primary" type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in securely"}</button>
        </form>
      ) : (
        <>
          <div className="admin-toolbar"><p>Changes here are saved to your Supabase database.</p><button className="admin-quiet" onClick={handleLogout} disabled={busy}>Sign out</button></div>
          <div className="admin-columns">
            <section className="admin-card">
              <p className="eyebrow">BRANDS</p><h2>Manage brands</h2>
              <form className="admin-inline-form" onSubmit={addBrand}><input aria-label="New brand name" required maxLength={80} placeholder="Add a brand" value={brandName} onChange={(event) => setBrandName(event.target.value)} /><button className="admin-primary" disabled={busy}>Add</button></form>
              <div className="admin-brand-list">{brands.map((brand) => <div className="admin-brand-row" key={brand.id}><span>{brand.name}</span><div><button aria-label={`Edit ${brand.name}`} onClick={() => editBrand(brand)} disabled={busy}>Edit</button><button aria-label={`Delete ${brand.name}`} onClick={() => deleteBrand(brand)} disabled={busy}>Delete</button></div></div>)}{brands.length === 0 && <p className="admin-empty">No brands yet. Add one above or import a CSV.</p>}</div>
              <p className="admin-small-note">Deleting a brand also deletes its size chart. You’ll be asked to confirm.</p>
            </section>

            <section className="admin-card" id="chart-editor">
              <p className="eyebrow">SIZE CHARTS</p><h2>{editingId ? "Edit size row" : "Add a size row"}</h2>
              <form className="chart-form" onSubmit={saveChart}>
                <label className="admin-label">Brand<select required value={form.brand_id} onChange={(event) => setForm({ ...form, brand_id: event.target.value })}><option value="">Choose brand</option>{brands.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}</select></label>
                <div className="admin-two-col"><label className="admin-label">Clothing<select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value as ChartForm["category"] })}><option>T-shirts</option><option>Tops</option></select></label><label className="admin-label">For<select value={form.gender} onChange={(event) => setForm({ ...form, gender: event.target.value as ChartForm["gender"] })}><option value="women">Women</option><option value="men">Men</option></select></label></div>
                <label className="admin-label">Size label<input required maxLength={20} placeholder="e.g. M or 10" value={form.size} onChange={(event) => setForm({ ...form, size: event.target.value })} /></label>
                <p className="admin-field-caption">Measurement ranges in centimetres (leave blank if unknown)</p>
                <div className="admin-two-col">{(["chest_min", "chest_max", "waist_min", "waist_max"] as const).map((field) => <label className="admin-label" key={field}>{field.replace("_", " ")}<input type="number" min="1" max="300" step="0.1" placeholder="cm" value={form[field]} onChange={(event) => setForm({ ...form, [field]: event.target.value })} /></label>)}</div>
                <label className="admin-label">Source link<input type="url" placeholder="https://…" value={form.source_link} onChange={(event) => setForm({ ...form, source_link: event.target.value })} /></label>
                <label className="admin-label">Last checked<input type="date" value={form.last_updated} onChange={(event) => setForm({ ...form, last_updated: event.target.value })} /></label>
                <div className="admin-form-actions"><button className="admin-primary" type="submit" disabled={busy || brands.length === 0}>{busy ? "Saving…" : editingId ? "Save changes" : "Add size row"}</button>{editingId && <button className="admin-quiet" type="button" onClick={() => { setEditingId(null); setForm({ ...emptyForm(), brand_id: form.brand_id }); }}>Cancel edit</button>}</div>
              </form>
            </section>
          </div>

          <section className="admin-card csv-card"><p className="eyebrow">BULK IMPORT</p><h2>Upload a CSV</h2><p className="admin-description">One row per size. Required columns: brand, category, gender, size, chest_min, chest_max, waist_min, waist_max. Include <code>source_link</code> and <code>last_updated</code> when you can.</p><div className="csv-actions"><a className="admin-quiet template-link" href="/size-chart-template.csv" download>Download CSV template ↓</a><form className="csv-form" onSubmit={importCsv}><input id="csv-upload" type="file" accept=".csv,text/csv" onChange={(event) => setCsvFile(event.target.files?.[0] ?? null)} /><button className="admin-primary" disabled={busy || !csvFile}>{busy ? "Importing…" : "Upload CSV"}</button></form></div></section>

          <section className="admin-card chart-list-card"><div className="chart-list-heading"><div><p className="eyebrow">CURRENT DATA</p><h2>Size chart rows <span className="count-badge">{charts.length}</span></h2></div></div>{charts.length ? <div className="chart-table-wrap"><table className="chart-table"><thead><tr><th>Brand &amp; size</th><th>Who / item</th><th>Chest (cm)</th><th>Waist (cm)</th><th>Updated</th><th /></tr></thead><tbody>{charts.map((chart) => <tr key={chart.id}><td><strong>{chart.brand}</strong><span>{chart.size}</span></td><td>{chart.gender} · {chart.category}</td><td>{chart.chest_min ?? "—"}–{chart.chest_max ?? "—"}</td><td>{chart.waist_min ?? "—"}–{chart.waist_max ?? "—"}</td><td>{chart.last_updated}</td><td className="row-actions"><button onClick={() => editChart(chart)}>Edit</button><button onClick={() => deleteChart(chart)} disabled={busy}>Delete</button></td></tr>)}</tbody></table></div> : <p className="admin-empty">No size rows yet. Add one above or upload a CSV.</p>}</section>
        </>
      )}
      <footer className="admin-footer">FitMatch · Keep sample and verified data clearly separated.</footer>
    </main>
  );
}
