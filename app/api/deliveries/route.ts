import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { calculateReconciliation } from "@/lib/reconciliation";
const schema = z.object({ date:z.string(), waybillNumber:z.string().min(1), supplierId:z.string(), poId:z.string(), driverName:z.string().min(1), storekeeperName:z.string().min(1), driverSignature:z.string().optional(), storekeeperSignature:z.string().optional(), notes:z.string().optional(), lines:z.array(z.object({poLineId:z.string(),qtyWaybill:z.number().nonnegative(),qtyPhysical:z.number().nonnegative(),condition:z.enum(["INTACT","DAMAGED","EXPIRED"]),expiryDate:z.string().optional()})).min(1)});
export async function POST(req:NextRequest) {
 const s=await getSession(); if(!s) return NextResponse.json({error:"Unauthorized"},{status:401});
 try {
  const b=schema.parse(await req.json());
  const po=await db.purchaseOrder.findFirst({where:{id:b.poId,organizationId:s.organizationId,supplierId:b.supplierId},include:{lines:{include:{item:true}}}});
  if(!po) return NextResponse.json({error:"Purchase order does not belong to this supplier or workspace."},{status:400});
  if(b.lines.some(l=>!po.lines.some(p=>p.id===l.poLineId))) return NextResponse.json({error:"One or more PO lines are invalid."},{status:400});
  const supplier=await db.supplier.findUnique({where:{id:b.supplierId}});
  const delivery=await db.$transaction(async tx=>{
   const d=await tx.delivery.create({data:{organizationId:s.organizationId,date:new Date(b.date),waybillNumber:b.waybillNumber,supplierId:b.supplierId,poId:b.poId,driverName:b.driverName,storekeeperName:b.storekeeperName,driverSignature:b.driverSignature,storekeeperSignature:b.storekeeperSignature,notes:b.notes}});
   let claimAmount=0; let hasException=false;
   for(const line of b.lines){
    const p=po.lines.find(x=>x.id===line.poLineId)!;
    const result=calculateReconciliation({qtyOrdered:p.qtyOrdered,qtyWaybill:line.qtyWaybill,qtyPhysical:line.qtyPhysical,unitPrice:p.unitPrice,tolerancePercent:supplier?.tolerancePercent||0,condition:line.condition,expiryDate:line.expiryDate?new Date(line.expiryDate):null});
    const {varianceWaybillPo,variancePhysicalWaybill,varianceValue,exception:flag}=result;
    if(flag){hasException=true;claimAmount+=Math.max(0,varianceValue);}
    await tx.deliveryLine.create({data:{deliveryId:d.id,poLineId:p.id,itemId:p.itemId,qtyOrdered:p.qtyOrdered,qtyWaybill:line.qtyWaybill,qtyPhysical:line.qtyPhysical,uom:p.uom,condition:line.condition,expiryDate:line.expiryDate?new Date(line.expiryDate):null,varianceWaybillPo,variancePhysicalWaybill,varianceValue}});
   }
   if(hasException){await tx.delivery.update({where:{id:d.id},data:{status:"CLAIM"}});if(claimAmount>0) await tx.claim.create({data:{organizationId:s.organizationId,deliveryId:d.id,supplierId:b.supplierId,amount:claimAmount}});}
   await tx.auditLog.create({data:{organizationId:s.organizationId,userId:s.id,entity:"Delivery",entityId:d.id,action:"CREATE",newValue:{waybillNumber:b.waybillNumber,status:hasException?"CLAIM":"OPEN"}}});
   return tx.delivery.findUnique({where:{id:d.id},include:{supplier:true,po:true,lines:{include:{item:true}}}});
  });
  return NextResponse.json(delivery,{status:201});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Could not record delivery."},{status:400});}
}