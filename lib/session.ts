import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
const secretValue = process.env.SESSION_SECRET;
if (process.env.NODE_ENV === "production" && (!secretValue || secretValue.length < 32)) throw new Error("SESSION_SECRET must be configured with at least 32 characters.");
const secret = new TextEncoder().encode(secretValue || "development-only-change-this-secret-32");
export type SessionUser = { id: string; email: string; name: string; role: "ADMIN" | "PROCUREMENT" | "STOREKEEPER"; organizationId: string };
export async function createSession(user: SessionUser) {
  const token = await new SignJWT(user).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("12h").sign(secret);
  (await cookies()).set("dw_session", token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 12 });
}
export async function getSession(): Promise<SessionUser | null> {
  const token = (await cookies()).get("dw_session")?.value;
  if (!token) return null;
  try { return (await jwtVerify(token, secret)).payload as unknown as SessionUser; } catch { return null; }
}
export async function destroySession() { (await cookies()).delete("dw_session"); }