import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getCourseMembership } from "@/lib/access";
import { assignmentLifecycle, assignmentStatusLabel } from "@/lib/assignmentStatus";
import { prisma } from "@/lib/db";
import { formatDue } from "@/lib/display";
import { formatPoints } from "@/lib/format";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ sort?: string }>;
};

export default async function CourseAssignmentsPage({ params, searchParams }: PageProps) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  if (!(await getCourseMembership(user.id, id))) notFound();

  const byDue = (await searchParams).sort === "due";
  const course = await prisma.course.findUnique({
    where: { id },
    include: {
      _count: { select: { students: true } },
      assignments: {
        orderBy: byDue
          ? [{ dueAt: { sort: "asc", nulls: "last" } }, { title: "asc" }]
          : { createdAt: "desc" },
        include: {
          rubric: { include: { criteria: true } },
          submissions: { select: { gradeResult: { select: { totalAwarded: true } } } },
        },
      },
    },
  });
  if (!course) notFound();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-read text-3xl font-semibold tracking-tight">Assignments</h1>
          <nav aria-label="Sort assignments" className="mt-3 flex gap-4 text-sm">
            <Link href={`/courses/${id}/assignments`} aria-current={!byDue ? "page" : undefined}
              className="text-muted aria-[current=page]:font-semibold aria-[current=page]:underline underline-offset-4">Newest first</Link>
            <Link href={`/courses/${id}/assignments?sort=due`} aria-current={byDue ? "page" : undefined}
              className="text-muted aria-[current=page]:font-semibold aria-[current=page]:underline underline-offset-4">Due date</Link>
          </nav>
        </div>
        <Link href={`/assignments/new?courseId=${course.id}`} className="btn btn-primary">
          + Create assignment
        </Link>
      </div>

      <section className="card overflow-hidden">
        {course.assignments.length === 0 ? (
          <p className="px-5 py-10 text-sm text-muted">No assignments yet.</p>
        ) : (
          <div className="gradebook assignment-table">
            <table>
              <thead>
                <tr>
                  <th>Assignment</th>
                  <th>Due</th>
                  <th>Submissions</th>
                  <th>Graded</th>
                  <th>Average</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {course.assignments.map((assignment) => {
                  const possible = assignment.rubric?.criteria.reduce((sum, row) => sum + row.maxPoints, 0) ?? 0;
                  const graded = assignment.submissions.filter((item) => item.gradeResult);
                  const avg =
                    graded.length === 0
                      ? null
                      : graded.reduce((sum, item) => sum + (item.gradeResult?.totalAwarded ?? 0), 0) / graded.length;
                  const status = assignmentLifecycle({
                    status: assignment.status,
                    hasRubric: Boolean(assignment.rubric),
                    dueAt: assignment.dueAt,
                  });
                  return (
                    <tr key={assignment.id}>
                      <td>
                        <Link href={`/assignments/${assignment.id}`} className="font-semibold hover:underline">
                          {assignment.title}
                        </Link>
                        <p className="mt-1 text-xs text-muted">{assignment.description || `${formatPoints(possible)} pts`}</p>
                      </td>
                      <td>{formatDue(assignment.dueAt)}</td>
                      <td className="font-mono tabular-nums">
                        {assignment.submissions.length}/{course._count.students || assignment.submissions.length}
                      </td>
                      <td className="font-mono tabular-nums">{graded.length}</td>
                      <td className="font-mono tabular-nums">{avg == null ? "—" : formatPoints(avg)}</td>
                      <td>{assignmentStatusLabel(status)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
