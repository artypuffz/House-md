// Minimal admin-page protection appropriate for a single-user personal
// app (build brief §34/§39): a password gate backed by a signed cookie,
// no user/account system. If ADMIN_PASSWORD isn't set, the admin page is
// left open — fine for purely local use, but README calls this out
// explicitly for anyone deploying publicly.

import { createHash } from "crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "admin_session";

export function isAdminConfigured(): boolean {
  return !!process.env.ADMIN_PASSWORD;
}

function expectedToken(): string {
  return createHash("sha256").update(`${process.env.ADMIN_PASSWORD}:medical-evidence-weekly`).digest("hex");
}

export async function isAdminAuthed(): Promise<boolean> {
  if (!isAdminConfigured()) return true;
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  return !!token && token === expectedToken();
}

export function checkPassword(password: string): boolean {
  return !!process.env.ADMIN_PASSWORD && password === process.env.ADMIN_PASSWORD;
}

export async function setAdminSessionCookie() {
  const store = await cookies();
  store.set(COOKIE_NAME, expectedToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearAdminSessionCookie() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}
