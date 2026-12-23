import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, isAdminRequest, isSameOrigin } from "@/lib/admin-server";

const requiredColumns = ["brand", "category", "gender", "size", "chest_min", "chest_max", "waist_min", "waist_max"];

function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        cell += character;
      }
    } else if (character === '"' && cell.length === 0) {
      quoted = true;
    } else if (character === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (character === "\n") {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = "";
    } else if (character !== "\r") {
      cell += character;
    }
  }
  if (quoted) throw new Error("CSV contains an unclosed quoted field.");
  if (cell.length || row.length) {
    row.push(cell.trim());
    rows.push(row);
  }
  return rows.filter((values) => values.some((value) => value.length > 0));
}

function numberOrNull(value: string) {
  if (!value) return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 300) throw new Error("Measurement values must be positive numbers up to 300 cm.");
  return parsed;
}

function validDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) ? value : new Date().toISOString().slice(0, 10);
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request origin was not accepted." }, { status: 403 });
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File) || !file.name.toLowerCase().endsWith(".csv") || file.size > 2_000_000) {
    return NextResponse.json({ error: "Choose a CSV file smaller than 2 MB." }, { status: 400 });
  }

  let rows: string[][];
  try {
    rows = parseCsv(await file.text());
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not read the CSV." }, { status: 400 });
  }
  if (rows.length < 2) return NextResponse.json({ error: "The CSV needs a header row and at least one size row." }, { status: 400 });
  const headers = rows[0].map((header) => header.toLowerCase().trim());
  if (requiredColumns.some((column) => !headers.includes(column))) {
    return NextResponse.json({ error: `Required columns: ${requiredColumns.join(", ")}. Optional columns: source_link, last_updated.` }, { status: 400 });
  }
  const column = (values: string[], name: string) => values[headers.indexOf(name)] ?? "";
  try {
    const parsedRows = rows.slice(1).map((values, index) => {
      const category = column(values, "category");
      const gender = column(values, "gender").toLowerCase();
      const size = column(values, "size");
      const brand = column(values, "brand");
      const chestMin = numberOrNull(column(values, "chest_min"));
      const chestMax = numberOrNull(column(values, "chest_max"));
      const waistMin = numberOrNull(column(values, "waist_min"));
      const waistMax = numberOrNull(column(values, "waist_max"));
      if (!brand || brand.length > 80 || !size || size.length > 20 ||
        !["T-shirts", "Tops"].includes(category) || !["men", "women"].includes(gender)) {
        throw new Error(`Invalid brand, category, gender, or size on CSV row ${index + 2}.`);
      }
      if ((chestMin !== null && chestMax !== null && chestMin > chestMax) ||
          (waistMin !== null && waistMax !== null && waistMin > waistMax)) {
        throw new Error(`A minimum is larger than its maximum on CSV row ${index + 2}.`);
      }
      const sourceLink = column(values, "source_link");
      if (sourceLink && !["http:", "https:"].includes(new URL(sourceLink).protocol)) {
        throw new Error(`Source link must use http or https on CSV row ${index + 2}.`);
      }
      return {
        brand: brand.trim(),
        category,
        gender,
        size: size.trim(),
        chest_min: chestMin,
        chest_max: chestMax,
        waist_min: waistMin,
        waist_max: waistMax,
        source_link: sourceLink || null,
        last_updated: validDate(column(values, "last_updated")),
      };
    });
    const brandNames = [...new Set(parsedRows.map((row) => row.brand))];
    const { data: existing, error: selectError } = await supabase.from("brands").select("id,name").in("name", brandNames);
    if (selectError) return NextResponse.json({ error: "Could not check the brand list." }, { status: 500 });
    const existingNames = new Set((existing ?? []).map((brand) => brand.name));
    const missingNames = brandNames.filter((name) => !existingNames.has(name));
    if (missingNames.length) {
      const { error } = await supabase.from("brands").insert(missingNames.map((name) => ({ name })));
      if (error) return NextResponse.json({ error: "Could not add brands from this CSV. Check for duplicate or invalid brand names." }, { status: 500 });
    }
    const { data: allBrands, error: brandError } = await supabase.from("brands").select("id,name").in("name", brandNames);
    if (brandError) return NextResponse.json({ error: "Could not match CSV rows to brands." }, { status: 500 });
    const brandIds = new Map((allBrands ?? []).map((brand) => [brand.name, brand.id]));
    const chartRows = parsedRows.map(({ brand, ...row }) => ({ ...row, brand_id: brandIds.get(brand) }));
    if (chartRows.some((row) => !row.brand_id)) return NextResponse.json({ error: "A CSV brand could not be matched." }, { status: 500 });
    const { error } = await supabase.from("size_charts").upsert(chartRows, { onConflict: "brand_id,category,gender,size" });
    if (error) return NextResponse.json({ error: "Could not import the size rows. Check the Supabase schema and try again." }, { status: 500 });
    return NextResponse.json({ imported: chartRows.length });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "The CSV contains invalid values." }, { status: 400 });
  }
}
