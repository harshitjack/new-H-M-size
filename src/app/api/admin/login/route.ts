import { NextRequest, NextResponse } from "next/server";
import { adminUnavailableMessage, getSupabaseAdmin, isSameOrigin, issueAdminSession, passwordMatches } from "@/lib/admin-server";

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Request origin was not accepted." }, { status: 403 });
  const body: unknown = await request.json().catch(() => null);
  const password = body && typeof body === "object" && "password" in body ? body.password : undefined;
  if (!getSupabaseAdmin() || !process.env.FITMATCH_ADMIN_PASSWORD || !process.env.FITMATCH_ADMIN_SESSION_SECRET || process.env.FITMATCH_ADMIN_SESSION_SECRET.length < 32) {
    return NextResponse.json({ error: adminUnavailableMessage() }, { status: 503 });
  }
  if (!passwordMatches(password)) return NextResponse.json({ error: "The password is not correct." }, { status: 401 });
  const response = NextResponse.json({ authenticated: true });
  if (!issueAdminSession(response)) return NextResponse.json({ error: adminUnavailableMessage() }, { status: 503 });
  return response;
}
