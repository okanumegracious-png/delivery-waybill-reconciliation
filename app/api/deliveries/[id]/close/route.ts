import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { isLineException } from "@/lib/reconciliation";

const schema = z.object({ resolutionReason: z.string().trim().min(10).max(2_000).optional() });

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session || !["ADMIN", "PROCUREMENT"].includes(session.role)) {
    return NextResponse.json({ error: "Not permitted" }, { status: 403 });
  }
  const { id } = await params;
  let body: z.infer<typeof schema>;
  try {
    body = schema.parse(await req.json().catch(() => ({})));
  } catch {
    return NextResponse.json({ error: "Provide a resolution note of at least 10 characters." }, { status: 400 });
  }

  const delivery = await db.delivery.findFirst({
    where: { id, organizationId: session.organizationId },
    include: { lines: true, supplier: true, claims: true },
  });
  if (!delivery) return NextResponse.json({ error: "Delivery not found" }, { status: 404 });
  if (!delivery.waybillPhotoData) {
    return NextResponse.json({ error: "Attach the supplier waybill photo before closing this delivery." }, { status: 409 });
  }

  const exceptions = delivery.lines.some(line => isLineException({
    qtyOrdered: line.qtyOrdered,
    variancePhysicalWaybill: line.variancePhysicalWaybill,
    tolerancePercent: delivery.supplier.tolerancePercent,
    condition: line.condition,
    expiryDate: line.expiryDate,
  }));
  if (exceptions) {
    if (!body.resolutionReason) {
      return NextResponse.json({ error: "A documented resolution note is required to close an exception delivery." }, { status: 409 });
    }
    const unresolvedClaims = delivery.claims.filter(claim => !["RECOVERED", "REJECTED"].includes(claim.status));
    if (unresolvedClaims.length) {
      return NextResponse.json({ error: "Resolve or reject every linked supplier claim before closing this delivery." }, { status: 409 });
    }
  }

  await db.$transaction(async tx => {
    await tx.delivery.update({ where: { id }, data: { status: "CLOSED" } });
    await tx.auditLog.create({
      data: {
        organizationId: session.organizationId,
        userId: session.id,
        entity: "Delivery",
        entityId: id,
        action: exceptions ? "CLOSE_WITH_EXCEPTION_RESOLUTION" : "CLOSE",
        newValue: exceptions ? { resolutionReason: body.resolutionReason, linkedClaims: delivery.claims.map(claim => ({ id: claim.id, status: claim.status })) } : undefined,
      },
    });
  });
  return NextResponse.json({ ok: true });
}
