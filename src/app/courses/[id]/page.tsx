import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getCourseMembership } from "@/lib/access";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ id: string }> };

export default async function CourseOverviewPage({ params }: PageProps) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const member = await getCourseMembership(user.id, id);
  if (!member) notFound();

  const course = await prisma.course.findUnique({
    where: { id },
    select: {
      id: true, name: true, code: true, semester: true, description: true,
      _count: { select: { students: true } },
      assignments: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          submissions: {
            select: { studentId: true, matchStatus: true, status: true, gradeResult: { select: { id: true } } },
          },
        },
      },
    },
  });
  if (!course) notFound();

  const progress = course.assignments.map(({ id, title, submissions }) => {
    const unmatched = submissions.filter((row) => row.matchStatus !== "matched" || !row.studentId).length;
    const failed = submissions.filter((row) => row.status === "failed").length;
    const graded = submissions.filter((row) => row.gradeResult).length;
    const issues = [
      unmatched ? `${unmatched} unmatched` : "",
      failed ? `${failed} failed` : "",
    ].filter(Boolean).join(" · ");
    return { id, title, graded, total: submissions.length, issues };
  });
  const flagged = progress.filter((item) => item.issues);
  const groups = [
    { label: "Needs attention", items: flagged },
    { label: flagged.length ? "Other assignments" : "Assignments", items: progress.filter((item) => !item.issues) },
  ];

  return (
    <main className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <h1 className="font-read text-2xl font-semibold tracking-tight sm:text-3xl">{course.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
            {(course.code || course.semester) && <span>{[course.code, course.semester].filter(Boolean).join(" · ")}</span>}
            <Link href={`/courses/${id}/roster`} className="underline underline-offset-4">
              {course._count.students} {course._count.students === 1 ? "student" : "students"}
            </Link>
            <Link href={`/courses/${id}/staff`} className="underline underline-offset-4">Teaching staff</Link>
          </div>
          {course.description && <p className="mt-3 max-w-prose text-sm text-muted">{course.description}</p>}
        </div>
        <Link href={`/assignments/new?courseId=${id}`} className="btn btn-primary">Create assignment</Link>
      </div>

      <section className="card px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2 py-4">
          <h2 className="text-lg font-semibold">Grading progress</h2>
          <Link href={`/courses/${id}/assignments`} className="text-sm font-medium underline underline-offset-4">
            All assignments ({progress.length})
          </Link>
        </div>
        {!progress.length && (
          <p className="border-t border-line py-6 text-sm text-muted">Create your first assignment to set up a rubric and collect submissions.</p>
        )}
        {groups.map(({ label, items }) => items.length > 0 && (
          <div key={label}>
            <h3 className="border-t border-line py-3 text-sm font-semibold">
              {label} <span className="ml-1 font-normal text-muted">{items.length}</span>
            </h3>
            <ul className="divide-y divide-line">
              {items.map(({ id, title, total, graded, issues }) => (
                <li key={id} className="grading-row">
                  <div className="min-w-0 [overflow-wrap:anywhere]">
                    <Link href={`/assignments/${id}`} className="font-medium hover:underline">{title}</Link>
                    {issues && <p className="mt-1 text-sm text-pen">{issues}</p>}
                  </div>
                  <div className="text-sm tabular-nums text-muted">
                    {total ? (
                      <>
                        {graded} of {total} graded
                        <div aria-hidden="true" className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-canvas">
                          <div className="h-full bg-mark" style={{ width: `${100 * graded / total}%` }} />
                        </div>
                      </>
                    ) : "No submissions"}
                  </div>
                  <Link
                    href={`/assignments/${id}/submissions${issues ? "#submissions-list" : ""}`}
                    className="btn btn-ghost"
                  >
                    {issues ? "Resolve" : total ? "Submissions" : "Upload"}
                    <span className="sr-only"> for {title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </main>
  );
}
