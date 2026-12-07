import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { apiError } from "@/lib/api-errors";

const schema = z.object({
  name: z.string().trim().min(2).max(160),
  email: z.string().email().max(254),
  password: z.string().min(12).max(256),
  role: z.enum(["ADMIN", "PROCUREMENT", "STOREKEEPER"]),
});

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required" }, { status: 403 });
  try {
    const body = schema.parse(await req.json());
    const user = await db.user.create({
      data: {
        organizationId: session.organizationId,
        name: body.name,
        email: body.email.toLowerCase(),
        passwordHash: await bcrypt.hash(body.password, 12),
        role: body.role,
      },
      select: { id: true, name: true, email: true, role: true, active: true, createdAt: true },
    });
    await db.auditLog.create({
      data: {
        organizationId: session.organizationId,
        userId: session.id,
        entity: "User",
        entityId: user.id,
        action: "CREATE",
        newValue: { email: user.email, role: user.role },
      },
    });
    return NextResponse.json(user, { status: 201 });
  } catch (error) {
    return apiError(error, "Could not create this user. Check the details and try again.", "POST /api/users");
  }
}
