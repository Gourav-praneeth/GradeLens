import { NextResponse } from "next/server";
import { guardAssignment } from "@/lib/access";
import { prisma } from "@/lib/db";
import { isHandwritingFlagged } from "@/lib/handwriting";
import { jsonError } from "@/lib/http";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string; sid: string }> };

// Clears a handwriting flag that detection got wrong, so the submission can be graded normally.
export async function DELETE(_request: Request, context: RouteContext) {
  const { id, sid } = await context.params;
  const access = await guardAssignment(id);
  if (!access.ok) return access.error;

  const submission = await prisma.submission.findFirst({
    where: { id: sid, assignmentId: id },
  });
  if (!submission) return jsonError("Submission not found.", 404);
  if (!isHandwritingFlagged(submission)) {
    return jsonError("This submission is not flagged as handwritten.");
  }
  if (!submission.extractedText.trim()) {
    return jsonError(
      "This PDF has no selectable text, so it cannot be graded as typed work. Use a score override instead.",
    );
  }

  const scoredZero = submission.status === "handwritten";
  await prisma.$transaction([
    ...(scoredZero ? [prisma.gradeResult.deleteMany({ where: { submissionId: sid } })] : []),
    prisma.submission.update({
      where: { id: sid },
      data: {
        handwrittenClearedAt: new Date(),
        handwrittenClearedById: access.user.id,
        ...(scoredZero ? { status: "uploaded" } : {}),
      },
    }),
  ]);
  return NextResponse.json({ ok: true });
}
