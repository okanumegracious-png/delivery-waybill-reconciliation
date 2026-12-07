import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession } from "@/lib/session";
export async function POST(req: NextRequest) {
  try {
    const body = z.object({ email: z.string().email(), password: z.string().min(1) }).parse(await req.json());
    const user = await db.user.findUnique({ where: { email: body.email.toLowerCase() } });
    if (!user || !user.active || !(await bcrypt.compare(body.password, user.passwordHash))) return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
    await createSession({ id: user.id, email: user.email, name: user.name, role: user.role, organizationId: user.organizationId });
    return NextResponse.json({ ok: true, name: user.name, role: user.role });
  } catch { return NextResponse.json({ error: "Please check your details and try again." }, { status: 400 }); }
}