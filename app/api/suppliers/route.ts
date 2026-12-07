import { NextRequest,NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
export async function POST(req:NextRequest){
 const s=await getSession();if(!s||s.role!=="ADMIN")return NextResponse.json({error:"Administrator access required"},{status:403});
 try{const b=z.object({name:z.string().min(2),contactName:z.string().optional(),email:z.string().email().optional().or(z.literal("")),phone:z.string().optional(),tolerancePercent:z.number().min(0).max(100).default(0)}).parse(await req.json());
 const supplier=await db.supplier.create({data:{organizationId:s.organizationId,...b,email:b.email||null}});
 await db.auditLog.create({data:{organizationId:s.organizationId,userId:s.id,entity:"Supplier",entityId:supplier.id,action:"CREATE"}});
 return NextResponse.json(supplier,{status:201});}catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Unable to add supplier."},{status:400});}
}