import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { safeStoredImageType } from "@/lib/image-validation";

export const runtime = "nodejs";
export const maxDuration = 60;

const lineSchema = z.object({
  description: z.string(),
  qty: z.number().nullable(),
  uom: z.string().nullable(),
  unit_price: z.number().nullable(),
  confidence: z.number().min(0).max(1),
});

const extractionSchema = z.object({
  waybill_number: z.string().nullable(),
  supplier_name: z.string().nullable(),
  delivery_date: z.string().nullable(),
  lines: z.array(lineSchema),
});

const responseFormat = {
  type: "json_schema",
  json_schema: {
    name: "waybill_extraction",
    strict: true,
    schema: {
      type: "object",
      additionalProperties: false,
      properties: {
        waybill_number: { type: ["string", "null"] },
        supplier_name: { type: ["string", "null"] },
        delivery_date: { type: ["string", "null"], description: "ISO 8601 date if clearly visible, otherwise null" },
        lines: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            properties: {
              description: { type: "string" },
              qty: { type: ["number", "null"] },
              uom: { type: ["string", "null"] },
              unit_price: { type: ["number", "null"] },
              confidence: { type: "number" }
            },
            required: ["description", "qty", "uom", "unit_price", "confidence"]
          }
        }
      },
      required: ["waybill_number", "supplier_name", "delivery_date", "lines"]
    }
  }
} as const;

export async function POST(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const delivery = await db.delivery.findFirst({
    where: { id, organizationId: session.organizationId },
    select: { id: true, waybillPhotoData: true, waybillPhotoType: true }
  });
  if (!delivery) return NextResponse.json({ error: "Delivery not found." }, { status: 404 });
  const contentType = safeStoredImageType(delivery.waybillPhotoType);
  if (!delivery.waybillPhotoData || !contentType) {
    return NextResponse.json({ error: "Attach a PNG, JPEG, or WebP waybill image before running OCR." }, { status: 400 });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Waybill OCR is not configured yet. Add OPENAI_API_KEY to the server environment." },
      { status: 503 }
    );
  }

  try {
    const base64 = Buffer.from(delivery.waybillPhotoData).toString("base64");
    const imageUrl = `data:${contentType};base64,${base64}`;
    const upstream = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(50000),
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0,
        max_tokens: 3000,
        response_format: responseFormat,
        messages: [
          {
            role: "system",
            content: "You extract data from supplier waybill photographs. Only transcribe information visibly present. Never infer missing quantities, prices, dates, supplier names, or item descriptions. Use null for missing or unreadable values. Keep one output line per distinct waybill line. Confidence is a number from 0 to 1 reflecting how clearly that line is readable."
          },
          {
            role: "user",
            content: [
              { type: "text", text: "Read this waybill. Return the waybill number, supplier name, delivery date, and item lines. Preserve the printed units and quantities. Do not calculate or guess." },
              { type: "image_url", image_url: { url: imageUrl, detail: "high" } }
            ]
          }
        ]
      })
    });

    if (!upstream.ok) {
      console.error("[api] POST /api/deliveries/[id]/extract-waybill provider request failed", { status: upstream.status });
      return NextResponse.json({ error: "The OCR provider could not process this image. Please retry or enter the details manually." }, { status: 502 });
    }

    const payload = await upstream.json();
    const rawContent = payload.choices?.[0]?.message?.content;
    if (typeof rawContent !== "string") {
      return NextResponse.json({ error: "The OCR provider returned an empty result. Please enter the details manually." }, { status: 502 });
    }

    const parsed = extractionSchema.parse(JSON.parse(rawContent));
    const confidenceAvg = parsed.lines.length
      ? parsed.lines.reduce((sum, line) => sum + line.confidence, 0) / parsed.lines.length
      : null;

    const extraction = await db.$transaction(async tx => {
      const saved = await tx.waybillExtraction.create({
        data: {
          deliveryId: delivery.id,
          rawJson: parsed,
          provider: "openai:gpt-4o-mini",
          confidenceAvg
        }
      });
      await tx.auditLog.create({
        data: {
          organizationId: session.organizationId,
          userId: session.id,
          entity: "WaybillExtraction",
          entityId: saved.id,
          action: "CREATE",
          newValue: { deliveryId: delivery.id, lineCount: parsed.lines.length, confidenceAvg }
        }
      });
      return saved;
    });

    return NextResponse.json({ id: extraction.id, ...parsed, confidence_avg: confidenceAvg });
  } catch (error) {
    console.error("[api] POST /api/deliveries/[id]/extract-waybill failed", { name: error instanceof Error ? error.name : "UnknownError" });
    return NextResponse.json({ error: "Waybill OCR failed. Check the image and try again, or enter the details manually." }, { status: 502 });
  }
}
