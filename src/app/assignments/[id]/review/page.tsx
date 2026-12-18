import Link from "next/link";
import { notFound } from "next/navigation";
import { AssignmentHeader } from "@/components/AssignmentHeader";
import { clusterDeductions, scoreDistribution } from "@/lib/consistency";
import { prisma } from "@/lib/db";
import { formatPoints, formatScore } from "@/lib/format";
import { requirePageAssignment, requirePageUser } from "@/lib/pageAuth";
import { studentDisplayName } from "@/lib/roster";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ id: string }> };

export default async function ReviewPage({ params }: PageProps) {
  const user = await requirePageUser();
  const { id } = await params;
  await requirePageAssignment(id, user.id);

  const assignment = await prisma.assignment.findUnique({
    where: { id },
    include: {
      submissions: {
        orderBy: { createdAt: "asc" },
        include: {
          student: true,
          gradeResult: {
            include: { scores: { include: { criterion: true } } },
          },
        },
      },
    },
  });
  if (!assignment) notFound();

  const graded = assignment.submissions.filter((item) => item.gradeResult);
  const clusters = clusterDeductions(
    graded.flatMap((submission) =>
      (submission.gradeResult?.scores ?? []).map((score) => ({
        submissionId: submission.id,
        studentName: studentDisplayName(submission),
        criterionId: score.criterionId,
        criterionLabel: score.criterion.label,
        maxPoints: score.criterion.maxPoints,
        pointsAwarded: score.pointsAwarded,
        deductionReason: score.deductionReason,
      })),
    ),
  );
  const inconsistent = clusters.filter((cluster) => cluster.inconsistent);
  const bands = scoreDistribution(
    graded.map((item) => ({
      awarded: item.gradeResult!.totalAwarded,
      possible: item.gradeResult!.totalPossible,
    })),
  );

  return (
    <div className="space-y-5">
      <AssignmentHeader assignment={assignment} current="review" />

      <section className="card grid items-center gap-6 p-5 md:grid-cols-2">
        <div>
          <h2 className="text-lg font-semibold">Grading review</h2>
          <p className="mt-1 text-sm tabular-nums text-muted">{graded.length} of {assignment.submissions.length} graded</p>
          {graded.length < 2 ? (
            <p className="mt-3 text-sm">
              <Link href={`/assignments/${id}/submissions`} className="underline">Grade at least two submissions</Link>
              {" "}to compare deductions.
            </p>
          ) : (
            <p className="mt-3 font-medium">
              {inconsistent.length === 0 ? "No conflicting marks found in similar deductions"
                : `${inconsistent.length} ${inconsistent.length === 1 ? "group has" : "groups have"} different marks for similar deductions`}
            </p>
          )}
          <p className="mt-2 text-sm text-muted">
            Automated grouping can miss equivalent answers or differently worded reasons. Review every deduction before export.
          </p>
        </div>
        <div>
          <h3 className="mb-3 font-semibold">Score distribution</h3>
          <ul className="space-y-2">
            {bands.map((band) => (
              <li key={band.label} className="grid grid-cols-[5.5rem_minmax(0,1fr)_3rem] items-center gap-2 text-sm tabular-nums">
                <span>{band.label}</span>
                <div className="h-2 rounded-full bg-canvas" aria-hidden="true">
                  <div className="h-full rounded-full bg-mark"
                    style={{ width: `${100 * band.count / Math.max(1, graded.length)}%` }} />
                </div>
                <span className="text-right">{band.count}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <h2 className="text-lg font-semibold">Deductions ({clusters.length} {clusters.length === 1 ? "group" : "groups"})</h2>
      {clusters.length === 0 ? (
        <section className="card px-5 py-8">
          <p className="text-sm text-muted">No deductions to review. Full-credit papers appear in Submissions.</p>
        </section>
      ) : (
        <section className="space-y-3">
          {clusters.map((cluster) => (
            <article key={`${cluster.criterionId}-${cluster.fingerprint}`} className="card px-5 py-5 [overflow-wrap:anywhere]">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{cluster.criterionLabel}</p>
                  <p className="mt-1 text-sm leading-6">{cluster.sampleReason}</p>
                </div>
                {cluster.inconsistent ? (
                  <span className="status status-bad">
                    Different marks · {formatPoints(cluster.minPoints)}–{formatPoints(cluster.maxPointsAwarded)} pts
                  </span>
                ) : cluster.comparable ? (
                  <span className="status status-ok">Same mark</span>
                ) : (
                  <span className="status">Single case</span>
                )}
              </div>
              <ul className="mt-4 divide-y divide-line border-t border-line">
                {cluster.rows.map((row) => (
                  <li key={row.submissionId} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                    <Link
                      href={`/assignments/${assignment.id}/submissions/${row.submissionId}#criterion-${row.criterionId}`}
                      className="font-medium underline underline-offset-4"
                    >
                      {row.studentName}
                    </Link>
                    <p className="tabular-nums text-mark">
                      {formatScore(row.pointsAwarded, row.maxPoints)}
                    </p>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
