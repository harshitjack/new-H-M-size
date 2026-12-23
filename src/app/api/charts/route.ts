import { connection, NextResponse } from "next/server";
import { BRANDS, SAMPLE_CHARTS } from "@/lib/size-data";
import { getSupabaseAdmin } from "@/lib/admin-server";

type PublicSize = { size: string; chestMin: number; chestMax: number; waistMin: number; waistMax: number };
type GroupedChart = {
  brand: string;
  gender: "men" | "women";
  category: "T-shirts" | "Tops";
  source: "DATABASE";
  sourceLink?: string;
  incomplete: boolean;
  sizes: PublicSize[];
};

export async function GET() {
  await connection();
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ brands: BRANDS, charts: SAMPLE_CHARTS, sample: true }, { headers: { "Cache-Control": "no-store" } });
  }

  const [{ data: brands, error: brandError }, { data: rows, error: chartError }] = await Promise.all([
    supabase.from("brands").select("id,name").order("name"),
    supabase.from("size_charts").select("brand_id,category,gender,size,chest_min,chest_max,waist_min,waist_max,source_link,last_updated").order("size"),
  ]);
  if (brandError || chartError) {
    return NextResponse.json({ error: "Could not load size charts from Supabase." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
  const namesById = new Map((brands ?? []).map((brand) => [brand.id, brand.name]));
  const grouped = new Map<string, GroupedChart>();
  for (const row of rows ?? []) {
    const brand = namesById.get(row.brand_id);
    if (!brand || (row.gender !== "men" && row.gender !== "women") || (row.category !== "T-shirts" && row.category !== "Tops")) continue;
    const key = `${brand}|${row.gender}|${row.category}`;
    const chart: GroupedChart = grouped.get(key) ?? {
      brand,
      gender: row.gender,
      category: row.category,
      source: "DATABASE" as const,
      incomplete: false,
      sizes: [],
    };
    if (!chart.sourceLink && typeof row.source_link === "string") {
      try {
        const source = new URL(row.source_link);
        if (source.protocol === "https:" || source.protocol === "http:") chart.sourceLink = source.toString();
      } catch {
        chart.sourceLink = undefined;
      }
    }
    if (row.chest_min === null || row.chest_max === null || row.waist_min === null || row.waist_max === null) {
      chart.incomplete = true;
      grouped.set(key, chart);
      continue;
    }
    chart.sizes.push({ size: row.size, chestMin: Number(row.chest_min), chestMax: Number(row.chest_max), waistMin: Number(row.waist_min), waistMax: Number(row.waist_max) });
    grouped.set(key, chart);
  }
  return NextResponse.json({ brands: (brands ?? []).map((brand) => brand.name), charts: [...grouped.values()], sample: false }, { headers: { "Cache-Control": "no-store" } });
}
