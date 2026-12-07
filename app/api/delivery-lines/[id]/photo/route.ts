import { NextRequest,NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
export const runtime="nodejs";
export async function POST(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 const s=await getSession();if(!s)return NextResponse.json({error:"Unauthorized"},{status:401});
 const {id}=await params;
 const line=await db.deliveryLine.findFirst({where:{id,delivery:{organizationId:s.organizationId}}});
 if(!line)return NextResponse.json({error:"Delivery line not found"},{status:404});
 const form=await req.formData();const file=form.get("photo");
 if(!(file instanceof File))return NextResponse.json({error:"Select a photo."},{status:400});
 if(!file.type.startsWith("image/")||file.size>5*1024*1024)return NextResponse.json({error:"Upload an image up to 5 MB."},{status:400});
 const bytes=Buffer.from(await file.arrayBuffer());
 await db.deliveryLine.update({where:{id},data:{photoName:file.name,photoType:file.type,photoData:bytes}});
 return NextResponse.json({ok:true,photoName:file.name});
}
export async function GET(_:NextRequest,{params}:{params:Promise<{id:string}>}){
 const s=await getSession();if(!s)return NextResponse.json({error:"Unauthorized"},{status:401});
 const {id}=await params;
 const line=await db.deliveryLine.findFirst({where:{id,delivery:{organizationId:s.organizationId}},select:{photoData:true,photoType:true}});
 if(!line?.photoData)return NextResponse.json({error:"Photo not found"},{status:404});
 return new NextResponse(Buffer.from(line.photoData),{headers:{"Content-Type":line.photoType||"application/octet-stream","Cache-Control":"private, no-store"}});
}
