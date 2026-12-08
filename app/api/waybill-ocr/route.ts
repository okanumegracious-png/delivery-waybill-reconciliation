import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { readSafeRasterImage } from "@/lib/image-validation";

export const runtime = "nodejs";
export const maxDuration = 60;

const line = z.object({
  description: z.string(),
  qty: z.number().nullable(),
  uom: z.string().nullable(),
  unit_price: z.number().nullable(),
  confidence: z.number().min(0).max(1)
});
const resultSchema = z.object({
  waybill_number: z.string().nullable(),
  supplier_name: z.string().nullable(),
  delivery_date: z.string().nullable(),
  lines: z.array(line)
});
const format = {
  type: "json_schema",
  json_schema: {
    name: "waybill_extraction",
    strict: true,
    schema: {
      type: "object", additionalProperties: false,
      properties: {
        waybill_number: { type: ["string", "null"] },
        supplier_name: { type: ["string", "null"] },
        delivery_date: { type: ["string", "null"] },
        lines: { type: "array", items: {
          type: "object", additionalProperties: false,
          properties: {
            description: { type: "string" },
            qty: { type: ["number", "null"] },
            uom: { type: ["string", "null"] },
            unit_price: { type: ["number", "null"] },
            confidence: { type: "number" }
          },
          required: ["description", "qty", "uom", "unit_price", "confidence"]
        }}
      },
      required: ["waybill_number", "supplier_name", "delivery_date", "lines"]
    }
  }
} as const;

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "Cloud OCR is not configured. Add OPENAI_API_KEY to the Render service environment." }, { status: 503 });

  try {
    const form = await req.formData();
    const photo = form.get("photo");
    if (!(photo instanceof File)) {
      return NextResponse.json({ error: "Choose a waybill image up to 5 MB." }, { status: 400 });
    }
    const image = await readSafeRasterImage(photo);
    const data = image.bytes.toString("base64");
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(50000),
      body: JSON.stringify({
        model: "gpt-4o-mini", temperature: 0, max_tokens: 3000, response_format: format,
        messages: [
          { role: "system", content: "Transcribe only visibly printed waybill information. Never infer missing values. Use null for unreadable values. Preserve one item per printed line. Confidence must be 0 to 1." },
          { role: "user", content: [
            { type: "text", text: "Extract waybill number, supplier, delivery date and each item line with description, quantity, unit, unit price and confidence." },
            { type: "image_url", image_url: { url: `data:${image.contentType};base64,${data}`, detail: "high" } }
          ]}
        ]
      })
    });
    if (!response.ok) {
      const providerBody = await response.text();
      let providerError: { message?: string; type?: string; code?: string } = {};
      try {
        const parsed = JSON.parse(providerBody);
        providerError = parsed?.error || {};
      } catch {
        // Do not expose provider response bodies to users or logs.
      }

      if (
        response.status === 429 &&
        (providerError.code === "insufficient_quota" ||
          providerError.code === "credit_balance_exhausted" ||
          providerError.type === "insufficient_quota")
      ) {
        return NextResponse.json({
          code: "OCR_CREDITS_EXHAUSTED",
          error: "Automatic waybill reading is temporarily unavailable because the OpenAI API account has no credits remaining. Add API credits to restore OCR, or continue by entering the details manually."
        }, { status: 503 });
      }

      if (response.status === 429) {
        return NextResponse.json({
          code: "OCR_RATE_LIMITED",
          error: "Waybill reading is temporarily busy. Wait a moment and try again, or enter the details manually."
        }, { status: 503 });
      }

      console.error("[api] POST /api/waybill-ocr provider request failed", { status: response.status, code: providerError.code });
      return NextResponse.json({
        code: "OCR_PROVIDER_ERROR",
        error: "The waybill reader could not process this image. You can retry or enter the details manually."
      }, { status: 502 });
    }
    const payload = await response.json();
    const parsed = resultSchema.parse(JSON.parse(payload.choices?.[0]?.message?.content || ""));
    return NextResponse.json({ ...parsed, confidence_avg: parsed.lines.length ? parsed.lines.reduce((n, x) => n + x.confidence, 0) / parsed.lines.length : null });
  } catch (error) {
    if (error instanceof Error && /image|file|SVG|PNG|JPEG|WebP|5 MB|contents do not match/i.test(error.message)) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("[api] POST /api/waybill-ocr failed", { name: error instanceof Error ? error.name : "UnknownError" });
    return NextResponse.json({ error: "OCR failed. Please retry or enter the details manually." }, { status: 502 });
  }
}
