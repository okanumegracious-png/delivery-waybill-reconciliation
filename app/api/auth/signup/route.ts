import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession } from "@/lib/session";

const schema = z.object({
  name: z.string().trim().min(2).max(160),
  email: z.string().trim().email().max(254),
  password: z.string().min(12).max(256),
});

const attempts = new Map<string, { count: number; resetAt: number }>();

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  const now = Date.now();
  const bucket = attempts.get(ip);
  if (bucket && bucket.resetAt > now && bucket.count >= 5) {
    return NextResponse.json({ error: "Too many account creation attempts. Please try again later." }, { status: 429, headers: { "Retry-After": String(Math.ceil((bucket.resetAt-now)/1000)), "Cache-Control": "no-store" } });
  }
  let body: z.infer<typeof schema>;
  try { body = schema.parse(await req.json()); }
  catch { return NextResponse.json({ error: "Enter your name, a valid email address, and a password of at least 12 characters." }, { status: 400 }); }

  const email = body.email.toLowerCase();
  try {
    const existing = await db.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) return NextResponse.json({ error: "An account with this email already exists. Sign in instead." }, { status: 409 });

    const passwordHash = await bcrypt.hash(body.password, 12);
    const user = await db.organization.create({
      data: {
        name: body.name + "'s private workspace",
        users: { create: { name: body.name, email, passwordHash, role: "ADMIN" } },
      },
      select: { id: true, name: true, users: { select: { id: true, name: true, email: true, role: true }, take: 1 } },
    });
    const account = user.users[0];
    await createSession({ id: account.id, email: account.email, name: account.name, role: account.role, organizationId: user.id });
    return NextResponse.json({ ok: true, name: account.name, role: account.role }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch {
    const current = attempts.get(ip);
    attempts.set(ip, { count: (current?.resetAt && current.resetAt > now ? current.count : 0) + 1, resetAt: now + 15 * 60 * 1000 });
    console.error("[api] POST /api/auth/signup account creation failed");
    return NextResponse.json({ error: "Could not create your account right now. Please try again." }, { status: 503 });
  }
}
