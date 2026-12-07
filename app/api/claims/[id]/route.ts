import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { apiError } from "@/lib/api-errors";

const schema = z.object({ status: z.enum(["OPEN", "SUBMITTED", "ACCEPTED", "REJECTED", "RECOVERED"]) });
const transitions: Record<string, string[]> = {
  OPEN: ["SUBMITTED"],
  SUBMITTED: ["ACCEPTED", "REJECTED"],
  ACCEPTED: ["RECOVERED"],
  REJECTED: ["SUBMITTED"],
  RECOVERED: [],
};

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session || !["ADMIN", "PROCUREMENT"].includes(session.role)) {
    return NextResponse.json({ error: "Only administrators and procurement officers can update claims." }, { status: 403 });
  }
  try {
    const { id } = await params;
    const { status } = schema.parse(await req.json());
    const claim = await db.claim.findFirst({ where: { id, organizationId: session.organizationId } });
    if (!claim) return NextResponse.json({ error: "Claim not found." }, { status: 404 });
    if (claim.status === status) return NextResponse.json(claim);
    if (!transitions[claim.status]?.includes(status)) {
      return NextResponse.json({ error: `Claim cannot move from ${claim.status} to ${status}.` }, { status: 409 });
    }
    const updated = await db.$transaction(async tx => {
      const result = await tx.claim.update({ where: { id }, data: { status } });
      await tx.auditLog.create({
        data: {
          organizationId: session.organizationId,
          userId: session.id,
          entity: "Claim",
          entityId: id,
          action: "STATUS_CHANGE",
          oldValue: { status: claim.status },
          newValue: { status },
        },
      });
      return result;
    });
    return NextResponse.json(updated);
  } catch (error) {
    return apiError(error, "Could not update this claim. Refresh and try again.", "PATCH /api/claims/[id]");
  }
}
