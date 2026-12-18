import Link from "next/link";
import { notFound } from "next/navigation";
import { AssignmentNav } from "@/components/AssignmentNav";
import { ScoreOverride } from "@/components/ScoreOverride";
import { ClearHandwritingButton, GradeOneButton } from "@/components/SubmissionPanel";
import { prisma } from "@/lib/db";
import { scanHelpText } from "@/lib/errors";
import { formatPoints, formatScore } from "@/lib/format";
import { isHandwritingFlagged } from "@/lib/handwriting";
import { requirePageAssignment, requirePageUser } from "@/lib/pageAuth";
import { studentDisplayName } from "@/lib/roster";
import { verifyEvidenceQuote } from "@/lib/rubricDraft";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ id: string; sid: string }> };

export default async function SubmissionPage({ params }: PageProps) {
  const user = await requirePageUser();
  const { id, sid } = await params;
  await requirePageAssignment(id, user.id);
  const submission = await prisma.submission.findFirst({
    where: { id: sid, assignmentId: id },
    include: {
      student: true,
      handwrittenClearedBy: { select: { name: true } },
      assignment: {
        include: {
          rubric: { include: { criteria: { orderBy: { sortOrder: "asc" } } } },
        },
      },
      gradeResult: {
        include: {
          scores: { include: { criterion: true } },
        },
      },
    },
  });

  if (!submission) {
    notFound();
  }

  const scores = submission.gradeResult
    ? [...submission.gradeResult.scores].sort(
        (a, b) => a.criterion.sortOrder - b.criterion.sortOrder,
      )
    : [];
  const hasText = Boolean(submission.extractedText.trim());
  const handwritten = isHandwritingFlagged(submission);
  const canGrade = Boolean(submission.assignment.rubric) && (hasText || handwritten);
  const siblings = await prisma.submission.findMany({
    where: { assignmentId: id },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  const index = siblings.findIndex((item) => item.id === sid);
  const previous = index > 0 ? siblings[index - 1] : null;
  const next = index >= 0 && index < siblings.length - 1 ? siblings[index + 1] : null;

  return (
    <div className="space-y-5 [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href={`/assignments/${id}/submissions`}
            className="text-sm text-muted hover:text-ink hover:underline"
          >
            Submissions
          </Link>
          <h1 className="mt-1 font-read text-2xl font-semibold tracking-tight sm:text-3xl">{studentDisplayName(submission)}</h1>
          <p className="mt-1 text-sm text-muted">
            {submission.assignment.title} · {submission.originalName}
          </p>
        </div>
        {submission.gradeResult ? (
          <p className="score-pill">
            {formatScore(submission.gradeResult.totalAwarded, submission.gradeResult.totalPossible)}
            <small>
              {scores.some((score) => score.overrideNote)
                ? "Override"
                : submission.status === "handwritten"
                  ? "Handwritten"
                  : "Graded"}
            </small>
          </p>
        ) : null}
      </div>
      <AssignmentNav assignmentId={id} current="submissions" />
      <nav aria-label="Browse submissions" className="flex flex-wrap items-center gap-3">
        {index >= 0 && <span className="mr-auto text-sm tabular-nums text-muted">Submission {index + 1} of {siblings.length}</span>}
        {previous && (
          <Link href={`/assignments/${id}/submissions/${previous.id}`} className="btn btn-ghost">← Previous</Link>
        )}
        {next && (
          <Link href={`/assignments/${id}/submissions/${next.id}`} className="btn btn-ghost">Next →</Link>
        )}
      </nav>

      <section className="card flex flex-wrap items-center gap-4 p-5 text-sm leading-6">
        <div className="min-w-0 flex-1 basis-80">
          {handwritten ? (
            <div className="space-y-1">
              <p className="font-semibold text-pen">
                {submission.status === "handwritten" ? "Handwritten — scored 0" : "Flagged as handwritten"}
              </p>
              <p>
                {submission.handwrittenReason}{" "}
                {submission.status === "handwritten"
                  ? "It was scored 0 without being sent to the model."
                  : "Grading will score it 0 without sending it to the model."}
              </p>
              {hasText ? (
                <p className="text-muted">
                  Detection can be wrong for short or math-heavy typed work. If this is typed, clear the flag and grade it normally.
                </p>
              ) : null}
            </div>
          ) : submission.status === "failed" ? (
            <p className="text-pen">
              Grading failed. The model may be unavailable.{" "}
              <Link href="/account#grading-key" className="underline">
                Check your API key
              </Link>
              , then try Grade again.
            </p>
          ) : submission.gradeResult?.summary ? (
            <p>{submission.gradeResult.summary}</p>
          ) : hasText ? (
            <p className="text-muted">
              {submission.assignment.rubric
                ? "Not graded yet. Grade this submission, or grade remaining papers from the list."
                : "Save a rubric before grading."}
            </p>
          ) : (
            <p className="text-pen">{scanHelpText(submission.extractWarning)}</p>
          )}
          {submission.handwrittenReason && submission.handwrittenClearedAt ? (
            <p className="mt-1 text-muted">
              Handwriting flag cleared by {submission.handwrittenClearedBy?.name ?? "a grader"} on{" "}
              {submission.handwrittenClearedAt.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}.
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-start gap-3">
          {handwritten && hasText ? (
            <ClearHandwritingButton assignmentId={id} submissionId={sid} />
          ) : null}
          <GradeOneButton
            assignmentId={id}
            submissionId={sid}
            disabled={!canGrade}
            label={submission.gradeResult ? "Grade again" : "Grade this submission"}
          />
        </div>
      </section>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <article className="card min-w-0 px-5 py-5 sm:px-6 lg:sticky lg:top-4">
          <h2 className="text-lg font-semibold">Student work</h2>
          {hasText ? (
            <pre tabIndex={0} aria-label="Student work" className="work-text mt-3 max-h-[55dvh] overflow-auto lg:max-h-[calc(100dvh-8rem)]">{submission.extractedText}</pre>
          ) : (
            <p className="mt-3 text-sm text-pen">{scanHelpText(submission.extractWarning)}</p>
          )}
        </article>

        <section className="min-w-0 space-y-3" aria-label="Criterion scores">
          <h2 className="text-lg font-semibold">Criterion scores</h2>
          {scores.length === 0 ? (
            <div className="card px-5 py-6">
              <p className="text-sm text-muted">
                {canGrade
                  ? "No scores yet. Grade this submission to see per-criterion marks."
                  : "This paper cannot be graded until it has extractable text and a saved rubric."}
              </p>
            </div>
          ) : (
            scores.map((score) => {
              const deducted = score.criterion.maxPoints - score.pointsAwarded;
              const unverified = Boolean(score.evidenceQuote && !verifyEvidenceQuote(submission.extractedText, score.evidenceQuote));
              return (
                <article key={score.id} id={`criterion-${score.criterionId}`} className="card scroll-mt-4 px-5 py-4 target:border-mark">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-semibold">{score.criterion.label}</p>
                    <p className="shrink-0 font-semibold tabular-nums text-mark">
                      {formatPoints(score.pointsAwarded)} / {formatPoints(score.criterion.maxPoints)}
                    </p>
                  </div>
                  <p className={`mt-1 text-sm tabular-nums ${deducted > 0 ? "text-pen" : "full-mark"}`}>
                    {deducted > 0 ? `−${formatPoints(deducted)}` : "Full credit"}
                  </p>
                  <p className="mt-2 text-sm leading-6">{score.deductionReason}</p>
                  <p className="mt-2 text-sm text-muted">
                    AI score: {formatPoints(score.modelPointsAwarded)} / {formatPoints(score.criterion.maxPoints)}
                    {score.modelPointsAwarded === score.criterion.maxPoints ? ` · ${score.criterion.fullCreditDescription}` : ""}
                  </p>
                  {score.evidenceQuote ? (
                    <div className="mt-2">
                      {unverified ? <p className="text-sm font-medium text-pen">Unverified quote · review against the student work</p> : null}
                      <blockquote className="border-l-2 border-mark bg-canvas p-3 font-read">{score.evidenceQuote}</blockquote>
                    </div>
                  ) : null}
                  <ScoreOverride
                    assignmentId={id}
                    submissionId={sid}
                    scoreId={score.id}
                    maxPoints={score.criterion.maxPoints}
                    pointsAwarded={score.pointsAwarded}
                    modelPointsAwarded={score.modelPointsAwarded}
                    overrideNote={score.overrideNote}
                  />
                </article>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
}
