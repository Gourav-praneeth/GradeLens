import Link from "next/link";
import { notFound } from "next/navigation";
import { AssignmentHeader } from "@/components/AssignmentHeader";
import {
  CanvasSubmissionImporter,
  GradeAllButton,
  SubmissionUploader,
} from "@/components/SubmissionPanel";
import { SubmissionList } from "@/components/SubmissionList";
import { prisma } from "@/lib/db";
import { formatScore } from "@/lib/format";
import { scanHelpText } from "@/lib/errors";
import { isHandwritingFlagged } from "@/lib/handwriting";
import { requirePageAssignment, requirePageUser } from "@/lib/pageAuth";
import { studentDisplayName } from "@/lib/roster";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ id: string }> };

function statusLabel(status: string, handwritten: boolean) {
  if (status === "handwritten") return "Handwritten — scored 0";
  if (handwritten && status !== "grading") return "Handwritten";
  if (status === "graded") return "Graded";
  if (status === "grading") return "Grading";
  if (status === "failed") return "Failed";
  return "Uploaded";
}

export default async function SubmissionsPage({ params }: PageProps) {
  const user = await requirePageUser();
  const { id } = await params;
  await requirePageAssignment(id, user.id);
  const assignment = await prisma.assignment.findUnique({
    where: { id },
    include: {
      rubric: true,
      course: {
        include: {
          students: {
            where: { enrollmentStatus: { not: "inactive" } },
            orderBy: { name: "asc" },
          },
        },
      },
      submissions: {
        orderBy: { createdAt: "asc" },
        include: { student: true, gradeResult: true },
      },
    },
  });
  if (!assignment) notFound();

  const papers = assignment.submissions.map((item) => {
    const needsMatch = item.matchStatus !== "matched" || !item.studentId;
    const handwritten = isHandwritingFlagged(item);
    const warning =
      handwritten || item.extractedText.trim() ? null : scanHelpText(item.extractWarning) || "No readable text.";
    return {
      id: item.id,
      name: studentDisplayName(item),
      file: item.originalName + (item.source === "canvas" ? " · Canvas" : ""),
      needsMatch,
      warning,
      handwritten,
      status: statusLabel(item.status, handwritten),
      score: item.gradeResult ? formatScore(item.gradeResult.totalAwarded, item.gradeResult.totalPossible) : null,
      ready: Boolean(assignment.rubric && !needsMatch && !warning && ["uploaded", "failed"].includes(item.status)),
    };
  });
  const priority = (paper: (typeof papers)[number]) =>
    paper.needsMatch ? 0 : paper.status === "Failed" || paper.warning || paper.handwritten ? 1 : paper.ready ? 2 : 3;
  papers.sort((a, b) => priority(a) - priority(b));
  const ready = papers.filter((paper) => paper.ready).length;
  const graded = papers.filter((paper) => paper.score).length;
  const issues = [
    { count: papers.filter((paper) => paper.needsMatch).length, label: "unmatched" },
    { count: papers.filter((paper) => paper.warning).length, label: "without text" },
    { count: papers.filter((paper) => paper.handwritten).length, label: "handwritten" },
    { count: papers.filter((paper) => paper.status === "Failed").length, label: "failed" },
  ].filter(({ count }) => count > 0);
  const roster =
    assignment.course?.students.map((student) => ({
      id: student.id,
      name: student.name,
      studentNumber: student.studentNumber,
      sisLoginId: student.sisLoginId,
    })) ?? [];

  return (
    <div className="space-y-5">
      <AssignmentHeader assignment={assignment} current="submissions" />

      <div className="card divide-y divide-line px-5">
        <details open={papers.length === 0} className="py-4">
          <summary className="cursor-pointer text-sm font-semibold">Upload files</summary>
          <div className="mt-4">
            <SubmissionUploader assignmentId={id} roster={roster} />
          </div>
        </details>
        <details className="py-4">
          <summary className="cursor-pointer text-sm font-semibold">Import from Canvas</summary>
          <div className="mt-4">
            <CanvasSubmissionImporter
              assignmentId={id}
              initialCanvasAssignmentId={assignment.canvasAssignmentId}
              enabled={Boolean(assignment.course?.canvasCourseId)}
            />
          </div>
        </details>
      </div>

      <section className="flex flex-wrap items-center justify-between gap-4" aria-label="Grading progress">
        <div className="text-sm">
          <h2 className="text-lg font-semibold tabular-nums">{graded} of {papers.length} graded</h2>
          {!assignment.rubric ? (
            <Link href={`/assignments/${id}`} className="underline">Set up a rubric before grading</Link>
          ) : ready > 0 && <p className="text-muted">{ready} ready to grade. Filters only change the list.</p>}
          {issues.length > 0 && (
            <p className="mt-1 text-pen">{issues.map(({ count, label }) => `${count} ${label}`).join(" · ")}</p>
          )}
        </div>
        <GradeAllButton assignmentId={id} disabled={!ready} />
      </section>
      <SubmissionList assignmentId={id} papers={papers} roster={roster} />
    </div>
  );
}
