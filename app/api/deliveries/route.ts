import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { calculateReconciliation } from "@/lib/reconciliation";
import { apiError } from "@/lib/api-errors";

const optionalDate = z.preprocess(value => value === "" || value == null ? undefined : value, z.coerce.date().optional());
const schema = z.object({
  date: z.coerce.date(),
  waybillNumber: z.string().trim().min(1).max(120),
  supplierId: z.string().min(1),
  poId: z.string().min(1),
  driverName: z.string().trim().min(1).max(160),
  storekeeperName: z.string().trim().min(1).max(160),
  driverSignature: z.string().max(100_000).optional(),
  storekeeperSignature: z.string().max(100_000).optional(),
  notes: z.string().max(5_000).optional(),
  lines: z.array(z.object({
    poLineId: z.string().min(1),
    qtyWaybill: z.number().finite().nonnegative(),
    qtyPhysical: z.number().finite().nonnegative(),
    condition: z.enum(["INTACT", "DAMAGED", "EXPIRED"]),
    expiryDate: optionalDate,
  })).min(1).max(500),
});

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  let body: z.infer<typeof schema>;
  try {
    body = schema.parse(await req.json());
  } catch (error) {
    return apiError(error, "Please check the delivery details and try again.", "POST /api/deliveries");
  }

  try {
    const po = await db.purchaseOrder.findFirst({
      where: { id: body.poId, organizationId: session.organizationId, supplierId: body.supplierId },
      include: { lines: { include: { item: true } } },
    });
    if (!po) return NextResponse.json({ error: "Purchase order does not belong to this supplier or workspace." }, { status: 400 });
    if (body.lines.some(line => !po.lines.some(poLine => poLine.id === line.poLineId))) {
      return NextResponse.json({ error: "One or more purchase-order lines are invalid." }, { status: 400 });
    }
    const supplier = await db.supplier.findFirst({
      where: { id: body.supplierId, organizationId: session.organizationId },
      select: { tolerancePercent: true },
    });
    if (!supplier) return NextResponse.json({ error: "Supplier not found." }, { status: 404 });

    const delivery = await db.$transaction(async tx => {
      const created = await tx.delivery.create({
        data: {
          organizationId: session.organizationId,
          date: body.date,
          waybillNumber: body.waybillNumber,
          supplierId: body.supplierId,
          poId: body.poId,
          driverName: body.driverName,
          storekeeperName: body.storekeeperName,
          driverSignature: body.driverSignature,
          storekeeperSignature: body.storekeeperSignature,
          notes: body.notes,
        },
      });
      let claimAmount = 0;
      let hasException = false;
      for (const line of body.lines) {
        const poLine = po.lines.find(item => item.id === line.poLineId)!;
        const result = calculateReconciliation({
          qtyOrdered: poLine.qtyOrdered,
          qtyWaybill: line.qtyWaybill,
          qtyPhysical: line.qtyPhysical,
          unitPrice: poLine.unitPrice,
          tolerancePercent: supplier.tolerancePercent,
          condition: line.condition,
          expiryDate: line.expiryDate ?? null,
        });
        if (result.exception) {
          hasException = true;
          claimAmount += Math.max(0, result.varianceValue);
        }
        await tx.deliveryLine.create({
          data: {
            deliveryId: created.id,
            poLineId: poLine.id,
            itemId: poLine.itemId,
            qtyOrdered: poLine.qtyOrdered,
            qtyWaybill: line.qtyWaybill,
            qtyPhysical: line.qtyPhysical,
            uom: poLine.uom,
            condition: line.condition,
            expiryDate: line.expiryDate ?? null,
            varianceWaybillPo: result.varianceWaybillPo,
            variancePhysicalWaybill: result.variancePhysicalWaybill,
            varianceValue: result.varianceValue,
          },
        });
      }
      if (hasException) {
        await tx.delivery.update({ where: { id: created.id }, data: { status: "CLAIM" } });
        if (claimAmount > 0) {
          await tx.claim.create({
            data: { organizationId: session.organizationId, deliveryId: created.id, supplierId: body.supplierId, amount: claimAmount },
          });
        }
      }
      await tx.auditLog.create({
        data: {
          organizationId: session.organizationId,
          userId: session.id,
          entity: "Delivery",
          entityId: created.id,
          action: "CREATE",
          newValue: { waybillNumber: body.waybillNumber, status: hasException ? "CLAIM" : "OPEN" },
        },
      });
      return tx.delivery.findUnique({
        where: { id: created.id },
        include: { supplier: true, po: true, lines: { include: { item: true } } },
      });
    });
    return NextResponse.json(delivery, { status: 201 });
  } catch (error) {
    return apiError(error, "Could not record this delivery. Check the waybill number and try again.", "POST /api/deliveries");
  }
}
