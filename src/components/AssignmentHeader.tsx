import Link from "next/link";
import { AssignmentNav } from "@/components/AssignmentNav";
import { ExportLinks } from "@/components/ExportLinks";

export function AssignmentHeader({
  assignment,
  current,
  children,
}: {
  assignment: { id: string; title: string; courseId: string | null };
  current: "assignment" | "submissions" | "review";
  children?: React.ReactNode;
}) {
  return (
    <header>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <Link
            className="text-sm text-muted hover:underline"
            href={assignment.courseId ? `/courses/${assignment.courseId}/assignments` : "/"}
          >
            ← {assignment.courseId ? "Assignments" : "Courses"}
          </Link>
          <h1 className="mt-1 font-read text-2xl font-semibold tracking-tight sm:text-3xl">
            {assignment.title}
          </h1>
          {children}
        </div>
        <ExportLinks assignmentId={assignment.id} />
      </div>
      <AssignmentNav current={current} assignmentId={assignment.id} />
    </header>
  );
}
