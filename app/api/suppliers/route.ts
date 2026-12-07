import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { apiError } from "@/lib/api-errors";

const schema = z.object({
  name: z.string().trim().min(2).max(160),
  contactName: z.string().max(160).optional(),
  email: z.string().email().max(254).optional().or(z.literal("")),
  phone: z.string().max(40).optional(),
  tolerancePercent: z.number().finite().min(0).max(100).default(0),
});

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required" }, { status: 403 });
  try {
    const body = schema.parse(await req.json());
    const supplier = await db.supplier.create({
      data: { organizationId: session.organizationId, ...body, email: body.email || null },
    });
    await db.auditLog.create({
      data: { organizationId: session.organizationId, userId: session.id, entity: "Supplier", entityId: supplier.id, action: "CREATE" },
    });
    return NextResponse.json(supplier, { status: 201 });
  } catch (error) {
    return apiError(error, "Unable to add this supplier. Check the details and try again.", "POST /api/suppliers");
  }
}
