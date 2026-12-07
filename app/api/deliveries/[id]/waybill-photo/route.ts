import { NextRequest,NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
export const runtime="nodejs";
export async function POST(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 const s=await getSession();if(!s)return NextResponse.json({error:"Unauthorized"},{status:401});
 const {id}=await params;
 const delivery=await db.delivery.findFirst({where:{id,organizationId:s.organizationId},select:{id:true}});
 if(!delivery)return NextResponse.json({error:"Delivery not found"},{status:404});
 const form=await req.formData();const file=form.get("photo");
 if(!(file instanceof File))return NextResponse.json({error:"Waybill photo is required."},{status:400});
 if(!file.type.startsWith("image/")||file.size>5*1024*1024)return NextResponse.json({error:"Upload an image up to 5 MB."},{status:400});
 await db.delivery.update({where:{id},data:{waybillPhotoName:file.name,waybillPhotoType:file.type,waybillPhotoData:Buffer.from(await file.arrayBuffer())}});
 return NextResponse.json({ok:true,photoName:file.name});
}
export async function GET(_:NextRequest,{params}:{params:Promise<{id:string}>}){
 const s=await getSession();if(!s)return NextResponse.json({error:"Unauthorized"},{status:401});
 const {id}=await params;
 const delivery=await db.delivery.findFirst({where:{id,organizationId:s.organizationId},select:{waybillPhotoData:true,waybillPhotoType:true}});
 if(!delivery?.waybillPhotoData)return NextResponse.json({error:"Photo not found"},{status:404});
 return new NextResponse(Buffer.from(delivery.waybillPhotoData),{headers:{"Content-Type":delivery.waybillPhotoType||"application/octet-stream","Cache-Control":"private, no-store"}});
}