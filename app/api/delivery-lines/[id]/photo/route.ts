import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { readSafeRasterImage, safeStoredImageType } from "@/lib/image-validation";
export const runtime = "nodejs";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const line = await db.deliveryLine.findFirst({ where: { id, delivery: { organizationId: session.organizationId } }, select: { id: true } });
  if (!line) return NextResponse.json({ error: "Delivery line not found" }, { status: 404 });
  try {
    const form = await req.formData();
    const file = form.get("photo");
    if (!(file instanceof File)) return NextResponse.json({ error: "Select a photo." }, { status: 400 });
    const image = await readSafeRasterImage(file);
    await db.deliveryLine.update({
      where: { id },
      data: { photoName: file.name.slice(0, 255), photoType: image.contentType, photoData: image.bytes },
    });
    return NextResponse.json({ ok: true, photoName: file.name });
  } catch (error) {
    if (error instanceof Error && /image|file|SVG|PNG|JPEG|WebP|5 MB|contents do not match/i.test(error.message)) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("[api] POST /api/delivery-lines/[id]/photo upload failed");
    return NextResponse.json({ error: "Could not save the evidence photo. Please try again." }, { status: 500 });
  }
}

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const line = await db.deliveryLine.findFirst({
    where: { id, delivery: { organizationId: session.organizationId } },
    select: { photoData: true, photoType: true },
  });
  const contentType = safeStoredImageType(line?.photoType ?? null);
  if (!line?.photoData || !contentType) return NextResponse.json({ error: "Photo not found" }, { status: 404 });
  return new NextResponse(Buffer.from(line.photoData), {
    headers: { "Content-Type": contentType, "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" },
  });
}
