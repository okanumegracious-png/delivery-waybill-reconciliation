import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSession, createSession } from "@/lib/session";

const schema = z.object({
  name: z.string().trim().min(2).max(160),
  email: z.string().trim().email().max(254),
  currentPassword: z.string().max(256).optional(),
  newPassword: z.string().min(12).max(256).optional(),
}).refine(value => !value.newPassword || !!value.currentPassword, { message: "Enter your current password to set a new password." });

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = await db.user.findFirst({
    where: { id: session.id, organizationId: session.organizationId, active: true },
    select: { id: true, name: true, email: true, role: true, createdAt: true },
  });
  if (!user) return NextResponse.json({ error: "Account not found." }, { status: 404 });
  return NextResponse.json(user, { headers: { "Cache-Control": "private, no-store" } });
}

export async function PATCH(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  let body: z.infer<typeof schema>;
  try { body = schema.parse(await req.json()); }
  catch { return NextResponse.json({ error: "Check your profile details. Passwords must contain at least 12 characters." }, { status: 400 }); }

  const current = await db.user.findFirst({ where: { id: session.id, organizationId: session.organizationId, active: true } });
  if (!current) return NextResponse.json({ error: "Account not found." }, { status: 404 });
  if (body.newPassword && !(await bcrypt.compare(body.currentPassword!, current.passwordHash))) {
    return NextResponse.json({ error: "Your current password is incorrect." }, { status: 400 });
  }
  const email = body.email.toLowerCase();
  const duplicate = await db.user.findFirst({ where: { email, NOT: { id: current.id } }, select: { id: true } });
  if (duplicate) return NextResponse.json({ error: "That email address is already in use." }, { status: 409 });

  try {
    const updated = await db.$transaction(async tx => {
      const user = await tx.user.update({
        where: { id: current.id },
        data: {
          name: body.name,
          email,
          ...(body.newPassword ? { passwordHash: await bcrypt.hash(body.newPassword, 12) } : {}),
        },
        select: { id: true, name: true, email: true, role: true, createdAt: true },
      });
      await tx.auditLog.create({ data: { organizationId: session.organizationId, userId: session.id, entity: "User", entityId: session.id, action: "PROFILE_UPDATE", newValue: { email: user.email, passwordChanged: !!body.newPassword } } });
      return user;
    });
    await createSession({ id: updated.id, email: updated.email, name: updated.name, role: updated.role, organizationId: session.organizationId });
    return NextResponse.json(updated, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    console.error("[api] PATCH /api/profile update failed");
    return NextResponse.json({ error: "Could not update your profile. Please try again." }, { status: 503 });
  }
}
