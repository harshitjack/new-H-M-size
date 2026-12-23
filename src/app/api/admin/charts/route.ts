import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, isAdminRequest, isSameOrigin } from "@/lib/admin-server";

const categories = ["T-shirts", "Tops"] as const;
const genders = ["men", "women"] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function optionalNumber(value: unknown) {
  if (value === "" || value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 && parsed <= 300 ? parsed : undefined;
}

export async function GET(request: NextRequest) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  const [{ data: brands, error: brandError }, { data: rows, error: chartError }] = await Promise.all([
    supabase.from("brands").select("id,name"),
    supabase.from("size_charts").select("*").order("category").order("gender").order("size"),
  ]);
  if (brandError || chartError) return NextResponse.json({ error: "Could not load size charts." }, { status: 500 });
  const brandNames = new Map((brands ?? []).map((brand) => [brand.id, brand.name]));
  return NextResponse.json({
    charts: (rows ?? []).map((row) => ({ ...row, brand: brandNames.get(row.brand_id) ?? "Unknown" })),
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request origin was not accepted." }, { status: 403 });
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  const body: unknown = await request.json().catch(() => null);
  if (!isRecord(body)) return NextResponse.json({ error: "Invalid chart data." }, { status: 400 });
  const { brand_id: brandId, category, gender, size } = body;
  if (typeof brandId !== "string" || !brandId || !categories.includes(category as typeof categories[number]) ||
    !genders.includes(gender as typeof genders[number]) || typeof size !== "string" || !size.trim() || size.length > 20) {
    return NextResponse.json({ error: "Brand, category, gender, and size are required." }, { status: 400 });
  }
  const chestMin = optionalNumber(body.chest_min);
  const chestMax = optionalNumber(body.chest_max);
  const waistMin = optionalNumber(body.waist_min);
  const waistMax = optionalNumber(body.waist_max);
  if (chestMin === undefined || chestMax === undefined || waistMin === undefined || waistMax === undefined) {
    return NextResponse.json({ error: "Measurements must be positive numbers up to 300 cm." }, { status: 400 });
  }
  if ((chestMin !== null && chestMax !== null && chestMin > chestMax) ||
      (waistMin !== null && waistMax !== null && waistMin > waistMax)) {
    return NextResponse.json({ error: "Minimum measurements cannot be larger than maximum measurements." }, { status: 400 });
  }
  const sourceLink = typeof body.source_link === "string" ? body.source_link.trim() : "";
  if (sourceLink) {
    try {
      if (!["http:", "https:"].includes(new URL(sourceLink).protocol)) throw new Error();
    } catch {
      return NextResponse.json({ error: "Source link must be a valid http or https URL." }, { status: 400 });
    }
  }
  const lastUpdated = typeof body.last_updated === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.last_updated)
    ? body.last_updated
    : new Date().toISOString().slice(0, 10);
  const { data, error } = await supabase.from("size_charts").upsert({
    brand_id: brandId,
    category,
    gender,
    size: size.trim(),
    chest_min: chestMin,
    chest_max: chestMax,
    waist_min: waistMin,
    waist_max: waistMax,
    source_link: sourceLink || null,
    last_updated: lastUpdated,
  }, { onConflict: "brand_id,category,gender,size" }).select().single();
  if (error) return NextResponse.json({ error: "Could not save this size. Check that the database schema is installed." }, { status: 500 });
  return NextResponse.json({ chart: data });
}

export async function DELETE(request: NextRequest) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request origin was not accepted." }, { status: 403 });
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  const body: unknown = await request.json().catch(() => null);
  const id = isRecord(body) && typeof body.id === "string" ? body.id : "";
  if (!id) return NextResponse.json({ error: "Choose a size chart row to delete." }, { status: 400 });
  const { error } = await supabase.from("size_charts").delete().eq("id", id);
  if (error) return NextResponse.json({ error: "Could not delete the size chart row." }, { status: 500 });
  return NextResponse.json({ deleted: true });
}
