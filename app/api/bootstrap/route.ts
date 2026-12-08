import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { isLineException, type Condition } from "@/lib/reconciliation";

type ExceptionLine = { qtyOrdered:number; variancePhysicalWaybill:number; condition:Condition; expiryDate:Date|null };

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const [suppliers, items, purchaseOrders, deliveries, claims, users] = await Promise.all([
    db.supplier.findMany({ where: { organizationId: session.organizationId, active: true }, orderBy: { name: "asc" } }),
    db.item.findMany({ where: { organizationId: session.organizationId }, orderBy: { description: "asc" } }),
    db.purchaseOrder.findMany({ where: { organizationId: session.organizationId }, include: { supplier: true, lines: { include: { item: true } } }, orderBy: { date: "desc" } }),
    db.delivery.findMany({ where: { organizationId: session.organizationId }, select: { id:true, date:true, waybillNumber:true, supplierId:true, poId:true, driverName:true, storekeeperName:true, status:true, notes:true, createdAt:true, supplier:true, po:true, lines: { select: { id:true, deliveryId:true, poLineId:true, itemId:true, qtyOrdered:true, qtyWaybill:true, qtyPhysical:true, uom:true, condition:true, expiryDate:true, varianceWaybillPo:true, variancePhysicalWaybill:true, varianceValue:true, photoName:true, item:true } }, claims: true }, orderBy: { date: "desc" } }),
    db.claim.findMany({ where: { organizationId: session.organizationId }, include: { supplier: true, delivery: true }, orderBy: { createdAt: "desc" } }),
    db.user.findMany({ where: { organizationId: session.organizationId }, select: { id:true, name:true, email:true, role:true, active:true, createdAt:true }, orderBy: { createdAt:"asc" } })
  ]);
  // Supplier tolerance is part of the agreed exception rule, so the read path must
  // use the same predicate as delivery capture instead of flagging any variance.
  const today = new Date();
  const toleranceBySupplier = new Map<string, number>(suppliers.map(s => [s.id, s.tolerancePercent] as [string, number]));
  const lineIsException = (line: ExceptionLine, supplierId: string) =>
    isLineException({ qtyOrdered: line.qtyOrdered, variancePhysicalWaybill: line.variancePhysicalWaybill, tolerancePercent: toleranceBySupplier.get(supplierId) ?? 0, condition: line.condition, expiryDate: line.expiryDate, today });
  const exceptions = deliveries.filter(d => d.lines.some(l => lineIsException(l, d.supplierId)));
  const recoveredValue = claims.filter(c => c.status === "RECOVERED").reduce((s,c) => s+c.amount,0);
  const supplierStats = suppliers.map(s => {
    const ds = deliveries.filter(d => d.supplierId === s.id);
    const lines = ds.flatMap(d => d.lines);
    const flagged = lines.filter(l => lineIsException(l, s.id)).length;
    return { ...s, deliveryCount: ds.length, exceptionRate: lines.length ? Math.round(flagged/lines.length*100) : 0 };
  });
  return NextResponse.json({ currentUser: { id: session.id, name: session.name, email: session.email, role: session.role }, suppliers, items, purchaseOrders, deliveries, claims, users, metrics: { openExceptions: exceptions.filter(d => d.status !== "CLOSED").length, recoveredValue, activeSuppliers: suppliers.length, openDeliveries: deliveries.filter(d => d.status === "OPEN").length }, supplierStats });
}
