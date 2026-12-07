import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
const schema = z.object({ poNumber: z.string().min(1), supplierId: z.string(), date: z.string().optional(), notes: z.string().optional(), lines: z.array(z.object({ description: z.string().min(1), qtyOrdered: z.number().positive(), uom: z.string().min(1), unitPrice: z.number().nonnegative(), category: z.string().optional() })).min(1) });
export async function POST(req: NextRequest) {
 const s = await getSession(); if (!s || !["ADMIN","PROCUREMENT"].includes(s.role)) return NextResponse.json({error:"Not permitted"},{status:403});
 try {
  const b = schema.parse(await req.json());
  const supplier = await db.supplier.findFirst({where:{id:b.supplierId,organizationId:s.organizationId}}); if(!supplier) return NextResponse.json({error:"Supplier not found"},{status:404});
  const po = await db.$transaction(async tx => {
   const created = await tx.purchaseOrder.create({data:{organizationId:s.organizationId,poNumber:b.poNumber,supplierId:b.supplierId,date:b.date?new Date(b.date):new Date(),notes:b.notes}});
   for(const line of b.lines) {
    const item = await tx.item.upsert({where:{organizationId_description:{organizationId:s.organizationId,description:line.description}},update:{baseUom:line.uom,category:line.category},create:{organizationId:s.organizationId,description:line.description,baseUom:line.uom,category:line.category}});
    await tx.purchaseOrderLine.create({data:{poId:created.id,itemId:item.id,qtyOrdered:line.qtyOrdered,uom:line.uom,unitPrice:line.unitPrice}});
   }
   await tx.auditLog.create({data:{organizationId:s.organizationId,userId:s.id,entity:"PurchaseOrder",entityId:created.id,action:"CREATE",newValue:{poNumber:b.poNumber,lines:b.lines.length}}});
   return tx.purchaseOrder.findUnique({where:{id:created.id},include:{supplier:true,lines:{include:{item:true}}}});
  });
  return NextResponse.json(po,{status:201});
 } catch(e) { return NextResponse.json({error:e instanceof Error?e.message:"Could not create purchase order."},{status:400}); }
}