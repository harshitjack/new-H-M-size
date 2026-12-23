import "server-only";
import { createHmac, createHash, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import type { NextRequest, NextResponse } from "next/server";

const SESSION_COOKIE = "fitmatch_admin";
const SESSION_SECONDS = 8 * 60 * 60;

export function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

function sessionSecret() {
  const secret = process.env.FITMATCH_ADMIN_SESSION_SECRET;
  return secret && secret.length >= 32 ? secret : undefined;
}

function sign(expires: string, secret: string) {
  return createHmac("sha256", secret).update(expires).digest("hex");
}

function equalHex(first: string, second: string) {
  if (!/^[\da-f]{64}$/i.test(first) || !/^[\da-f]{64}$/i.test(second)) return false;
  return timingSafeEqual(Buffer.from(first, "hex"), Buffer.from(second, "hex"));
}

export function issueAdminSession(response: NextResponse) {
  const secret = sessionSecret();
  if (!secret) return false;
  const expires = String(Math.floor(Date.now() / 1000) + SESSION_SECONDS);
  response.cookies.set(SESSION_COOKIE, `${expires}.${sign(expires, secret)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
  return true;
}

export function clearAdminSession(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
}

export function isAdminRequest(request: NextRequest) {
  const secret = sessionSecret();
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!secret || !token) return false;
  const [expires, signature] = token.split(".");
  if (!expires || !signature || Number(expires) <= Math.floor(Date.now() / 1000)) return false;
  return equalHex(signature, sign(expires, secret));
}

export function isSameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  return !origin || new URL(origin).origin === new URL(request.url).origin;
}

export function passwordMatches(candidate: unknown) {
  const expected = process.env.FITMATCH_ADMIN_PASSWORD;
  if (typeof candidate !== "string" || !expected) return false;
  const candidateHash = createHash("sha256").update(candidate).digest();
  const expectedHash = createHash("sha256").update(expected).digest();
  return timingSafeEqual(candidateHash, expectedHash);
}

export function adminUnavailableMessage() {
  return "Admin access is not configured. Set the Supabase URL, service role key, admin password, and a session secret of at least 32 characters.";
}

export function setNoStore(response: NextResponse) {
  response.headers.set("Cache-Control", "no-store");
  return response;
}
