import { NextRequest, NextResponse } from "next/server";
import { clearAdminSession, isAdminRequest } from "@/lib/admin-server";

export async function GET(request: NextRequest) {
  return NextResponse.json({ authenticated: isAdminRequest(request) }, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(request: NextRequest) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const response = NextResponse.json({ authenticated: false });
  clearAdminSession(response);
  return response;
}
