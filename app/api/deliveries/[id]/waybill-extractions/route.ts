import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
const schema=z.object({
 waybill_number:z.string().nullable(),supplier_name:z.string().nullable(),delivery_date:z.string().nullable(),
 lines:z.array(z.object({description:z.string(),qty:z.number().nullable(),uom:z.string().nullable(),unit_price:z.number().nullable(),confidence:z.number().min(0).max(1)}))
});
export async function POST(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 const s=await getSession();if(!s)return NextResponse.json({error:"Unauthorized"},{status:401});
 const {id}=await params;
 const delivery=await db.delivery.findFirst({where:{id,organizationId:s.organizationId},select:{id:true}});
 if(!delivery)return NextResponse.json({error:"Delivery not found"},{status:404});
 try{
  const parsed=schema.parse(await req.json());
  const confidenceAvg=parsed.lines.length?parsed.lines.reduce((n,x)=>n+x.confidence,0)/parsed.lines.length:null;
  const saved=await db.waybillExtraction.create({data:{deliveryId:id,rawJson:parsed,provider:"openai:gpt-4o-mini",confidenceAvg}});
  await db.auditLog.create({data:{organizationId:s.organizationId,userId:s.id,entity:"WaybillExtraction",entityId:saved.id,action:"CREATE",newValue:{deliveryId:id,lineCount:parsed.lines.length,confidenceAvg}}});
  return NextResponse.json({id:saved.id,ok:true});
 }catch{return NextResponse.json({error:"Invalid extraction result."},{status:400});}
}
