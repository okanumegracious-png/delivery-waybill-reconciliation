import { NextResponse } from "next/server";
import { ZodError } from "zod";

type PrismaLikeError = { code?: string; meta?: { target?: unknown } };

export function apiError(error: unknown, fallback: string, route: string) {
  if (error instanceof ZodError) {
    return NextResponse.json({ error: "Please check the submitted fields and try again." }, { status: 400 });
  }
  const candidate = error as PrismaLikeError | null;
  const code = candidate && typeof candidate === "object" ? candidate.code : undefined;
  // Keep request payloads and Prisma query arguments out of both client responses and logs.
  console.error("[api]", route, { name: error instanceof Error ? error.name : "UnknownError", code });
  if (code === "P2002") {
    const target = String(candidate?.meta?.target ?? "");
    const message = route === "POST /api/deliveries" && target.includes("waybillNumber")
      ? "That waybill number is already recorded."
      : "A record with those details already exists.";
    return NextResponse.json({ error: message }, { status: 409 });
  }
  if (code === "P2003") return NextResponse.json({ error: "A related record could not be found. Refresh and try again." }, { status: 400 });
  if (code === "P2025") return NextResponse.json({ error: "The requested record was not found." }, { status: 404 });
  return NextResponse.json({ error: fallback }, { status: 500 });
}
