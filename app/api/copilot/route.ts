import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { safeStoredImageType } from "@/lib/image-validation";

export const runtime = "nodejs";
export const maxDuration = 60;

const requestSchema = z.object({
  deliveryId: z.string().min(1).max(128),
  mode: z.enum(["review", "extract", "claim"]).default("review"),
});

const resultSchema = z.object({
  summary: z.string(),
  discrepancy_explanations: z.array(z.object({
    item: z.string(),
    finding: z.string(),
    likely_causes: z.array(z.string()),
    financial_exposure: z.number().nullable(),
  })),
  evidence_gaps: z.array(z.string()),
  recommended_actions: z.array(z.string()),
  claim_draft: z.object({
    subject: z.string(),
    body: z.string(),
  }),
  document_extraction: z.object({
    waybill_number: z.string().nullable(),
    supplier_name: z.string().nullable(),
    delivery_date: z.string().nullable(),
    lines: z.array(z.object({
      description: z.string(),
      qty: z.number().nullable(),
      uom: z.string().nullable(),
      unit_price: z.number().nullable(),
      confidence: z.number().min(0).max(1),
    })),
  }),
});

const responseFormat = {
  type: "json_schema",
  json_schema: {
    name: "reconciliation_copilot",
    strict: true,
    schema: {
      type: "object",
      additionalProperties: false,
      properties: {
        summary: { type: "string" },
        discrepancy_explanations: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            properties: {
              item: { type: "string" },
              finding: { type: "string" },
              likely_causes: { type: "array", items: { type: "string" } },
              financial_exposure: { type: ["number", "null"] }
            },
            required: ["item", "finding", "likely_causes", "financial_exposure"]
          }
        },
        evidence_gaps: { type: "array", items: { type: "string" } },
        recommended_actions: { type: "array", items: { type: "string" } },
        claim_draft: {
          type: "object",
          additionalProperties: false,
          properties: { subject: { type: "string" }, body: { type: "string" } },
          required: ["subject", "body"]
        },
        document_extraction: {
          type: "object",
          additionalProperties: false,
          properties: {
            waybill_number: { type: ["string", "null"] },
            supplier_name: { type: ["string", "null"] },
            delivery_date: { type: ["string", "null"] },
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
      },
      required: ["summary", "discrepancy_explanations", "evidence_gaps", "recommended_actions", "claim_draft", "document_extraction"]
    }
  }
} as const;

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let input: z.infer<typeof requestSchema>;
  try {
    input = requestSchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Choose a valid delivery to review." }, { status: 400 });
  }

  const delivery = await db.delivery.findFirst({
    where: { id: input.deliveryId, organizationId: session.organizationId },
    include: {
      supplier: { select: { name: true, email: true, contactName: true } },
      po: { select: { poNumber: true, date: true, lines: { include: { item: { select: { description: true } } } } } },
      lines: { include: { item: { select: { description: true } } } },
      claims: { select: { amount: true, status: true } }
    }
  });
  if (!delivery) return NextResponse.json({ error: "Delivery not found." }, { status: 404 });

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({
      code: "AI_NOT_CONFIGURED",
      error: "The Reconciliation Copilot is not connected yet. Add OPENAI_API_KEY to the Render service environment to enable AI reviews."
    }, { status: 503 });
  }

  const imageParts: Array<{ type: "image_url"; image_url: { url: string; detail: "high" } }> = [];
  const waybillType = safeStoredImageType(delivery.waybillPhotoType);
  if (delivery.waybillPhotoData && waybillType) {
    imageParts.push({
      type: "image_url",
      image_url: { url: `data:${waybillType};base64,${Buffer.from(delivery.waybillPhotoData).toString("base64")}`, detail: "high" }
    });
  }
  for (const line of delivery.lines) {
    const contentType = safeStoredImageType(line.photoType);
    if (line.photoData && contentType && imageParts.length < 7) {
      imageParts.push({
        type: "image_url",
        image_url: { url: `data:${contentType};base64,${Buffer.from(line.photoData).toString("base64")}`, detail: "high" }
      });
    }
  }

  const facts = {
    mode: input.mode,
    delivery: {
      waybillNumber: delivery.waybillNumber,
      date: delivery.date.toISOString(),
      status: delivery.status,
      supplier: delivery.supplier,
      purchaseOrder: delivery.po.poNumber,
      driver: delivery.driverName,
      storekeeper: delivery.storekeeperName,
      notes: delivery.notes,
      claims: delivery.claims,
      lines: delivery.lines.map(line => ({
        item: line.item.description,
        ordered: line.qtyOrdered,
        waybill: line.qtyWaybill,
        physicallyReceived: line.qtyPhysical,
        unit: line.uom,
        condition: line.condition,
        expiryDate: line.expiryDate?.toISOString() ?? null,
        varianceWaybillVsPO: line.varianceWaybillPo,
        variancePhysicalVsWaybill: line.variancePhysicalWaybill,
        varianceValue: line.varianceValue,
        evidencePhotoAttached: Boolean(line.photoData)
      })),
      purchaseOrderLines: delivery.po.lines.map(line => ({
        item: line.item.description,
        ordered: line.qtyOrdered,
        unit: line.uom,
        unitPrice: line.unitPrice
      })),
      waybillPhotoAttached: Boolean(delivery.waybillPhotoData),
      evidencePhotoCount: delivery.lines.filter(line => Boolean(line.photoData)).length
    }
  };

  const systemPrompt = [
    "You are the Reconciliation Copilot inside a procurement delivery-control system.",
    "Use only the supplied structured facts and visible evidence images. Never invent facts, dates, signatures, supplier admissions, contract terms, or causes.",
    "Explain ordered vs waybill vs physically received quantities separately. Distinguish observed facts from possible causes.",
    "Calculate exposure only from supplied varianceValue values. Use null if the value is not grounded.",
    "Flag missing waybill photos, missing item evidence photos for damaged/short lines, unreadable documents, unclear labels, and missing supporting details.",
    "For document extraction, transcribe only visibly readable waybill data. Use null for unknown values and confidence from 0 to 1.",
    "Draft a factual, professional supplier claim. Do not threaten legal action or assert liability beyond the recorded evidence. The draft is for human review and must not be sent.",
    "Recommended actions must be practical and must not change records or approve payment.",
    "Return empty arrays when no discrepancy or evidence gap exists. Return all required JSON fields."
  ].join(" ");

  try {
    const userContent: Array<Record<string, unknown>> = [
      { type: "text", text: `Review this delivery. Mode: ${input.mode}. Structured facts: ${JSON.stringify(facts)}. Explain every material discrepancy, inspect attached waybill and evidence photos, identify evidence gaps, recommend next steps, draft a claim if justified, and extract visible waybill fields. If no image is attached, state that extraction cannot be verified from an image.` },
      ...imageParts
    ];
    const upstream = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(50000),
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0,
        max_tokens: 3500,
        response_format: responseFormat,
        messages: [{ role: "system", content: systemPrompt }, { role: "user", content: userContent }]
      })
    });

    if (!upstream.ok) {
      let providerError: { code?: string; type?: string } = {};
      try { providerError = (await upstream.json())?.error ?? {}; } catch { /* provider response is intentionally not exposed */ }
      if (upstream.status === 429 && (providerError.code === "insufficient_quota" || providerError.code === "credit_balance_exhausted" || providerError.type === "insufficient_quota")) {
        return NextResponse.json({
          code: "AI_CREDITS_EXHAUSTED",
          error: "The AI provider account has no API credits available. Add API credits or billing to restore Copilot analysis. Your delivery records are unchanged."
        }, { status: 503 });
      }
      if (upstream.status === 429) {
        return NextResponse.json({ code: "AI_RATE_LIMITED", error: "The Copilot is temporarily rate-limited. Wait a moment and try again." }, { status: 503 });
      }
      console.error("[api] POST /api/copilot provider request failed", { status: upstream.status, code: providerError.code });
      return NextResponse.json({ error: "The Copilot could not complete this review. Try again or continue the reconciliation manually." }, { status: 502 });
    }

    const payload = await upstream.json();
    const raw = payload.choices?.[0]?.message?.content;
    if (typeof raw !== "string") return NextResponse.json({ error: "The Copilot returned an empty review. Please retry." }, { status: 502 });
    const result = resultSchema.parse(JSON.parse(raw));

    const extractionRecord = delivery.waybillPhotoData && waybillType
      ? await db.waybillExtraction.create({
          data: {
            deliveryId: delivery.id,
            rawJson: result.document_extraction,
            provider: "openai:gpt-4o-mini:copilot",
            confidenceAvg: result.document_extraction.lines.length
              ? result.document_extraction.lines.reduce((sum, line) => sum + line.confidence, 0) / result.document_extraction.lines.length
              : null
          }
        })
      : null;

    await db.auditLog.create({
      data: {
        organizationId: session.organizationId,
        userId: session.id,
        entity: "Delivery",
        entityId: delivery.id,
        action: "AI_COPILOT_REVIEW",
        newValue: {
          mode: input.mode,
          discrepancyCount: result.discrepancy_explanations.length,
          evidenceGapCount: result.evidence_gaps.length,
          imageCount: imageParts.length,
          extractionRecordId: extractionRecord?.id ?? null
        }
      }
    });

    return NextResponse.json({
      ...result,
      reviewedAt: new Date().toISOString(),
      imageCount: imageParts.length,
      extractionRecordId: extractionRecord?.id ?? null
    });
  } catch (error) {
    console.error("[api] POST /api/copilot failed", { name: error instanceof Error ? error.name : "UnknownError" });
    return NextResponse.json({ error: "Copilot review failed. Check the evidence and try again." }, { status: 502 });
  }
}
