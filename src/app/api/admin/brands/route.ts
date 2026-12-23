import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, isAdminRequest, isSameOrigin } from "@/lib/admin-server";

export async function GET(request: NextRequest) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  const { data, error } = await supabase.from("brands").select("id,name").order("name");
  if (error) return NextResponse.json({ error: "Could not load brands." }, { status: 500 });
  return NextResponse.json({ brands: data }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request origin was not accepted." }, { status: 403 });
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  const body: unknown = await request.json().catch(() => null);
  const name = body && typeof body === "object" && "name" in body && typeof body.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 80) return NextResponse.json({ error: "Enter a brand name up to 80 characters." }, { status: 400 });
  const { data, error } = await supabase.from("brands").insert({ name }).select("id,name").single();
  if (error) return NextResponse.json({ error: error.code === "23505" ? "That brand already exists." : "Could not add brand." }, { status: error.code === "23505" ? 409 : 500 });
  return NextResponse.json({ brand: data }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request origin was not accepted." }, { status: 403 });
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  const body: unknown = await request.json().catch(() => null);
  const id = body && typeof body === "object" && "id" in body && typeof body.id === "string" ? body.id : "";
  const name = body && typeof body === "object" && "name" in body && typeof body.name === "string" ? body.name.trim() : "";
  if (!id || !name || name.length > 80) return NextResponse.json({ error: "Enter a brand name up to 80 characters." }, { status: 400 });
  const { data, error } = await supabase.from("brands").update({ name }).eq("id", id).select("id,name").single();
  if (error) return NextResponse.json({ error: error.code === "23505" ? "That brand name already exists." : "Could not update brand." }, { status: error.code === "23505" ? 409 : 500 });
  return NextResponse.json({ brand: data });
}

export async function DELETE(request: NextRequest) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request origin was not accepted." }, { status: 403 });
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  const body: unknown = await request.json().catch(() => null);
  const id = body && typeof body === "object" && "id" in body && typeof body.id === "string" ? body.id : "";
  if (!id) return NextResponse.json({ error: "Choose a brand to delete." }, { status: 400 });
  const { error } = await supabase.from("brands").delete().eq("id", id);
  if (error) return NextResponse.json({ error: "Could not delete brand." }, { status: 500 });
  return NextResponse.json({ deleted: true });
}
