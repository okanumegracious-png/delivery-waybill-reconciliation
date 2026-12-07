import { NextRequest,NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
export async function POST(req:NextRequest){
 const s=await getSession();if(!s||s.role!=="ADMIN")return NextResponse.json({error:"Administrator access required"},{status:403});
 try{
  const b=z.object({name:z.string().min(2),email:z.string().email(),password:z.string().min(12),role:z.enum(["ADMIN","PROCUREMENT","STOREKEEPER"])}).parse(await req.json());
  const user=await db.user.create({data:{organizationId:s.organizationId,name:b.name,email:b.email.toLowerCase(),passwordHash:await bcrypt.hash(b.password,12),role:b.role},select:{id:true,name:true,email:true,role:true,active:true,createdAt:true}});
  await db.auditLog.create({data:{organizationId:s.organizationId,userId:s.id,entity:"User",entityId:user.id,action:"CREATE",newValue:{email:user.email,role:user.role}}});
  return NextResponse.json(user,{status:201});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Could not create user."},{status:400});}
}