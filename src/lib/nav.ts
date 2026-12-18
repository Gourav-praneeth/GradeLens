export type CourseNavItem = { href: string; label: string; exact?: boolean; id: string };

export function courseWorkspaceNav(courseId: string): { course: CourseNavItem[]; management: CourseNavItem[] } {
  const root = `/courses/${courseId}`;
  return {
    course: [
      { id: "overview", href: root, label: "Overview", exact: true },
      { id: "assignments", href: `${root}/assignments`, label: "Assignments" },
      { id: "roster", href: `${root}/roster`, label: "Roster" },
      { id: "grades", href: `${root}/grades`, label: "Grades" },
    ],
    management: [
      { id: "staff", href: `${root}/staff`, label: "Teaching staff" },
      { id: "settings", href: `${root}/settings`, label: "Course settings" },
    ],
  };
}

export function activeCourseSection(pathname: string, courseId: string): string {
  if (pathname.startsWith("/assignments/")) return "assignments";
  const root = `/courses/${courseId}`;
  if (pathname === root) return "overview";
  if (pathname.startsWith(`${root}/assignments`)) return "assignments";
  if (pathname.startsWith(`${root}/roster`)) return "roster";
  if (pathname.startsWith(`${root}/grades`)) return "grades";
  if (pathname.startsWith(`${root}/analytics`)) return "settings";
  if (pathname.startsWith(`${root}/staff`)) return "staff";
  if (pathname.startsWith(`${root}/settings`)) return "settings";
  return "overview";
}
