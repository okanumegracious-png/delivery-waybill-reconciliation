import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession } from "@/lib/session";
import { clearLoginFailures, loginIsRateLimited, recordLoginFailure } from "@/lib/login-rate-limit";

const schema = z.object({ email: z.string().email().max(254), password: z.string().min(1).max(256) });

export async function POST(req: NextRequest) {
  let body: z.infer<typeof schema>;
  try {
    body = schema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Please enter a valid email address and password." }, { status: 400 });
  }

  const email = body.email.toLowerCase();
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || req.headers.get("x-real-ip")
    || "unknown";
  const retryAfter = loginIsRateLimited(ip, email);
  if (retryAfter > 0) {
    return NextResponse.json(
      { error: "Too many unsuccessful sign-in attempts. Please wait before trying again." },
      { status: 429, headers: { "Retry-After": String(retryAfter), "Cache-Control": "no-store" } }
    );
  }

  try {
    const user = await db.user.findUnique({ where: { email } });
    const passwordMatches = user ? await bcrypt.compare(body.password, user.passwordHash) : false;
    if (!user || !user.active || !passwordMatches) {
      recordLoginFailure(ip, email);
      return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401, headers: { "Cache-Control": "no-store" } });
    }
    clearLoginFailures(ip, email);
    await createSession({ id: user.id, email: user.email, name: user.name, role: user.role, organizationId: user.organizationId });
    return NextResponse.json({ ok: true, name: user.name, role: user.role }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    console.error("[api] POST /api/auth/login authentication service unavailable");
    return NextResponse.json({ error: "Sign-in is temporarily unavailable. Please try again." }, { status: 503 });
  }
}
