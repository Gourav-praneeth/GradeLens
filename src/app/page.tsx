import { RailIcon } from "@/components/RailIcons";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { courseMonogram, courseRoleLabel, courseRoleSummary } from "@/lib/courseOptions";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

type PageProps = { searchParams: Promise<{ q?: string | string[] }> };

export default async function CoursesDashboard({ searchParams }: PageProps) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { q: search } = await searchParams;
  const q = Array.isArray(search) ? search[0] : search;
  const query = q?.trim().toLowerCase() ?? "";

  const memberships = await prisma.courseMember.findMany({
    where: { userId: user.id },
    include: {
      course: {
        include: {
          _count: { select: { assignments: true, students: true } },
          members: { where: { role: "owner" }, select: { user: { select: { name: true } } } },
        },
      },
    },
    orderBy: { course: { name: "asc" } },
  });

  const visible = memberships.filter((row) => {
    if (!query) return true;
    const hay = `${row.course.name} ${row.course.code ?? ""} ${row.course.semester ?? ""}`.toLowerCase();
    return hay.includes(query);
  });
  const roleSummary = courseRoleSummary(visible.map((row) => row.role));

  const groups = [
    { label: "Active", rows: visible.filter(({ course }) => course.status !== "archived") },
    { label: "Archived", rows: visible.filter(({ course }) => course.status === "archived") },
  ];

  return (
    <main className="page-wrap space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-read text-2xl font-semibold tracking-tight sm:text-3xl">Courses</h1>
        <Link href="/courses/new" className="btn btn-primary">
          <span aria-hidden="true">+</span> Add course
        </Link>
      </div>
      {query ? (
        <div className="flex flex-wrap items-center gap-x-4 text-sm">
          <p className="[overflow-wrap:anywhere]">{visible.length} {visible.length === 1 ? "result" : "results"} for “{q?.trim()}”</p>
          <Link href="/" className="font-semibold underline underline-offset-4">Clear search</Link>
        </div>
      ) : roleSummary ? <p className="text-sm text-muted">{roleSummary}</p> : null}

      {!visible.length && (
        <section className="card px-6 py-10">
          <h2 className="text-lg font-semibold">{query ? "No matching courses" : "No courses yet"}</h2>
          <p className="mt-2 text-sm text-muted">
            {query ? "Try a course name, code, or semester." : "Select Add course to set up your roster and first assignment."}
          </p>
        </section>
      )}
      {groups.map(({ label, rows }) => rows.length > 0 && (
        <section key={label}>
          <h2 className="mb-3 font-semibold">{label} <span className="ml-1 text-sm font-normal text-muted">{rows.length}</span></h2>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {rows.map(({ course, role }) => (
              <article key={course.id} className="card course-card" style={{ ["--course-accent" as string]: course.accent }}>
                <Link href={`/courses/${course.id}`} className="course-summary">
                  <div className="flex items-center justify-between gap-3 text-sm text-muted">
                    <span className="font-medium">{[course.code, course.semester].filter(Boolean).join(" · ") || courseMonogram(course.name)}</span>
                    <span className="status">{courseRoleLabel(role)}</span>
                  </div>
                  <h3 className="mt-3 text-lg font-semibold leading-snug">{course.name}</h3>
                  <p className="mt-1 text-sm text-muted">{course.members[0]?.user.name ?? "Instructor not set"}</p>
                </Link>
                <div className="course-shortcuts">
                  <Link href={`/courses/${course.id}/roster`}>
                    <RailIcon name="roster" /> {course._count.students} {course._count.students === 1 ? "student" : "students"}
                    <span className="sr-only"> in {course.name}</span>
                  </Link>
                  <Link href={`/courses/${course.id}/assignments`}>
                    <RailIcon name="assignments" /> {course._count.assignments} {course._count.assignments === 1 ? "assignment" : "assignments"}
                    <span className="sr-only"> in {course.name}</span>
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}
