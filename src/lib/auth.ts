import { createHmac, timingSafeEqual } from "crypto";
import type { NextRequest } from "next/server";

/**
 * Cookie-based admin session. A single admin credential (ADMIN_PASSWORD env
 * var) unlocks write access; visitors browse without signing in. Sessions
 * are stateless HMAC-signed tokens in an httpOnly cookie, so no session
 * store is needed and restarts don't log the admin out.
 */

export const ADMIN_COOKIE = "greenjob_admin";
const SESSION_DAYS = 7;
export const SESSION_MAX_AGE_SECONDS = SESSION_DAYS * 24 * 60 * 60;

function signingKey(): string | null {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) return null;
  // dedicated secret preferred; deriving from the password is an acceptable
  // fallback since changing the password then also invalidates sessions
  return process.env.SESSION_SECRET ?? `greenjob-session:${password}`;
}

function sign(payload: string, key: string): string {
  return createHmac("sha256", key).update(payload).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

/** Whether admin login is possible at all (env var configured). */
export function isAuthConfigured(): boolean {
  return !!process.env.ADMIN_PASSWORD;
}

export function checkPassword(password: string): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  return !!expected && safeEqual(password, expected);
}

export function createSessionToken(): string {
  const key = signingKey();
  if (!key) throw new Error("ADMIN_PASSWORD is not configured");
  const expiresAt = String(Date.now() + SESSION_MAX_AGE_SECONDS * 1000);
  return `${expiresAt}.${sign(expiresAt, key)}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const key = signingKey();
  if (!key) return false;
  const [expiresAt, signature] = token.split(".");
  if (!expiresAt || !signature) return false;
  if (!safeEqual(signature, sign(expiresAt, key))) return false;
  return Number(expiresAt) > Date.now();
}

export function isAdminRequest(request: NextRequest): boolean {
  return verifySessionToken(request.cookies.get(ADMIN_COOKIE)?.value);
}
