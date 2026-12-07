import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { isLineException } from "@/lib/reconciliation";
export async function POST(_:Request,{params}:{params:Promise<{id:string}>}) {
 const s=await getSession(); if(!s||!["ADMIN","PROCUREMENT"].includes(s.role)) return NextResponse.json({error:"Not permitted"},{status:403});
 const {id}=await params;
 const d=await db.delivery.findFirst({where:{id,organizationId:s.organizationId},include:{lines:true,supplier:true}});
 if(!d)return NextResponse.json({error:"Delivery not found"},{status:404});
 if(!d.waybillPhotoData)return NextResponse.json({error:"Attach the supplier waybill photo before closing this delivery."},{status:409});
 const exceptions=d.lines.some(l=>isLineException({qtyOrdered:l.qtyOrdered,variancePhysicalWaybill:l.variancePhysicalWaybill,tolerancePercent:d.supplier.tolerancePercent,condition:l.condition,expiryDate:l.expiryDate}));
 if(exceptions)return NextResponse.json({error:"Resolve or formally document all exceptions before closing this delivery."},{status:409});
 await db.delivery.update({where:{id},data:{status:"CLOSED"}});
 await db.auditLog.create({data:{organizationId:s.organizationId,userId:s.id,entity:"Delivery",entityId:id,action:"CLOSE"}});
 return NextResponse.json({ok:true});
}
