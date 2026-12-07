import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { apiError } from "@/lib/api-errors";

const schema = z.object({
  poNumber: z.string().trim().min(1).max(120),
  supplierId: z.string().min(1),
  date: z.coerce.date().optional(),
  notes: z.string().max(5_000).optional(),
  lines: z.array(z.object({
    description: z.string().trim().min(1).max(500),
    qtyOrdered: z.number().finite().positive(),
    uom: z.string().trim().min(1).max(40),
    unitPrice: z.number().finite().nonnegative(),
    category: z.string().max(120).optional(),
  })).min(1).max(500),
});

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || !["ADMIN", "PROCUREMENT"].includes(session.role)) {
    return NextResponse.json({ error: "Not permitted" }, { status: 403 });
  }
  try {
    const body = schema.parse(await req.json());
    const supplier = await db.supplier.findFirst({
      where: { id: body.supplierId, organizationId: session.organizationId, active: true },
    });
    if (!supplier) return NextResponse.json({ error: "Supplier not found or inactive." }, { status: 404 });

    const po = await db.$transaction(async tx => {
      const created = await tx.purchaseOrder.create({
        data: {
          organizationId: session.organizationId,
          poNumber: body.poNumber,
          supplierId: body.supplierId,
          date: body.date ?? new Date(),
          notes: body.notes,
        },
      });
      for (const line of body.lines) {
        const item = await tx.item.upsert({
          where: { organizationId_description: { organizationId: session.organizationId, description: line.description } },
          update: { baseUom: line.uom, category: line.category },
          create: { organizationId: session.organizationId, description: line.description, baseUom: line.uom, category: line.category },
        });
        await tx.purchaseOrderLine.create({
          data: { poId: created.id, itemId: item.id, qtyOrdered: line.qtyOrdered, uom: line.uom, unitPrice: line.unitPrice },
        });
      }
      await tx.auditLog.create({
        data: {
          organizationId: session.organizationId,
          userId: session.id,
          entity: "PurchaseOrder",
          entityId: created.id,
          action: "CREATE",
          newValue: { poNumber: body.poNumber, lines: body.lines.length },
        },
      });
      return tx.purchaseOrder.findUnique({
        where: { id: created.id },
        include: { supplier: true, lines: { include: { item: true } } },
      });
    });
    return NextResponse.json(po, { status: 201 });
  } catch (error) {
    return apiError(error, "Could not create this purchase order. Check the PO number and details.", "POST /api/purchase-orders");
  }
}
