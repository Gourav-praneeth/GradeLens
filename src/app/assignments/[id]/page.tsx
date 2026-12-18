import Link from "next/link";
import { notFound } from "next/navigation";
import { AssignmentHeader } from "@/components/AssignmentHeader";
import { DeleteAssignment } from "@/components/DeleteAssignment";
import { RubricEditor } from "@/components/RubricEditor";
import { courseDisplayName } from "@/lib/courseName";
import { prisma } from "@/lib/db";
import { formatPoints } from "@/lib/format";
import { requirePageAssignment, requirePageUser } from "@/lib/pageAuth";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ id: string }> };

export default async function AssignmentPage({ params }: PageProps) {
  const user = await requirePageUser();
  const { id } = await params;
  await requirePageAssignment(id, user.id);

  const assignment = await prisma.assignment.findUnique({
    where: { id },
    include: {
      course: true,
      rubric: { include: { criteria: { orderBy: { sortOrder: "asc" } } } },
      _count: { select: { submissions: true } },
    },
  });
  if (!assignment) notFound();
  const hasGrades = assignment._count.submissions > 0 && Boolean(await prisma.gradeResult.findFirst({
    where: { submission: { assignmentId: id } },
    select: { id: true },
  }));

  const total =
    assignment.rubric?.criteria.reduce((sum, row) => sum + row.maxPoints, 0) ?? 0;
  const courseName = courseDisplayName(assignment);

  return (
    <div className="space-y-5">
      <AssignmentHeader assignment={assignment} current="assignment">
        <p className="mt-1 text-sm text-muted">
          {assignment.courseId ? (
            <Link href={`/courses/${assignment.courseId}`} className="hover:text-ink hover:underline">
              {courseName}
            </Link>
          ) : (
            courseName
          )}
          {assignment.rubric
            ? ` · ${formatPoints(total)} pts · ${assignment._count.submissions} ${assignment._count.submissions === 1 ? "submission" : "submissions"}`
            : " · Generate a rubric before grading"}
        </p>
      </AssignmentHeader>

      <details className="card px-5 py-4">
        <summary className="cursor-pointer font-semibold">Questions and official solutions</summary>
        <div className="mt-4 grid gap-5 border-t border-line pt-4 lg:grid-cols-2">
          <article className="min-w-0">
            <h2 className="text-sm font-semibold text-muted">Questions</h2>
            <pre className="work-text mt-3 text-ink">{assignment.questionsText}</pre>
          </article>
          <article className="min-w-0">
            <h2 className="text-sm font-semibold text-muted">Official solutions</h2>
            <pre className="work-text mt-3 text-ink">{assignment.solutionsText}</pre>
          </article>
        </div>
      </details>

      <section className="card px-5 py-6 sm:px-8">
        <RubricEditor
          assignmentId={assignment.id}
          hasGrades={hasGrades}
          initialCriteria={
            assignment.rubric?.criteria.map((row) => ({
              id: row.id,
              label: row.label,
              maxPoints: row.maxPoints,
              fullCreditDescription: row.fullCreditDescription,
            })) ?? []
          }
        />
      </section>
      <div className="flex flex-wrap items-center justify-between gap-4">
        {assignment.rubric ? (
          <Link href={`/assignments/${assignment.id}/submissions`} className="btn btn-ghost">
            Go to submissions
          </Link>
        ) : <p className="text-sm text-muted">Save a rubric before grading.</p>}
        <DeleteAssignment assignmentId={assignment.id} title={assignment.title} />
      </div>
    </div>
  );
}
