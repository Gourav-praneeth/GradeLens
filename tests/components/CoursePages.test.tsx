import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import Dashboard from "@/app/page";
import Overview from "@/app/courses/[id]/page";

const { findMany, findUnique } = vi.hoisted(() => ({ findMany: vi.fn(), findUnique: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getCurrentUser: () => ({ id: "teacher" }) }));
vi.mock("@/lib/access", () => ({ getCourseMembership: () => ({ role: "owner" }) }));
vi.mock("@/lib/db", () => ({
  prisma: { courseMember: { findMany }, course: { findUnique } },
}));

const course = {
  id: "cs",
  name: "Computer Organization",
  code: "CSE 230",
  semester: "Fall 2026",
  members: [{ user: { name: "Morgan Reed" } }],
  _count: { students: 1, assignments: 2 },
};

describe("Courses dashboard", () => {
  it("puts active courses first and links directly to the roster and assignments", async () => {
    findMany.mockResolvedValueOnce([
      { role: "ta", course: { ...course, id: "past", name: "Algorithms", status: "archived" } },
      { role: "owner", course: { ...course, status: "active" } },
    ]);
    const html = renderToStaticMarkup(await Dashboard({ searchParams: Promise.resolve({}) }));
    expect(html).toMatch(/Active.*Computer Organization.*Archived.*Algorithms/);
    expect(html).toContain('href="/courses/cs/roster"');
    expect(html).toContain('href="/courses/cs/assignments"');
    expect(html).toContain("1 student<");
    expect(html).toContain("2 assignments<");
  });

  it("offers a way back after an empty search", async () => {
    findMany.mockResolvedValueOnce([{ role: "ta", course }]);
    const html = renderToStaticMarkup(await Dashboard({ searchParams: Promise.resolve({ q: "networks" }) }));
    expect(html).toContain("No matching courses");
    expect(html).toMatch(/href="\/"[^>]*>Clear search/);
    expect(html).not.toContain(course.name);
  });
});

describe("Course grading progress", () => {
  async function renderOverview(assignments: unknown[]) {
    findUnique.mockResolvedValueOnce({ ...course, assignments });
    return renderToStaticMarkup(await Overview({ params: Promise.resolve({ id: course.id }) }));
  }

  it("shows every flagged assignment first and counts saved grades across uploaded submissions", async () => {
    const submission = { studentId: "student", matchStatus: "matched", gradeResult: { id: "grade" } };
    const html = await renderOverview([
      { id: "empty", title: "Lab", submissions: [] },
      ...Array.from({ length: 6 }, (_, id) => ({
        id, title: `Quiz ${id}`, submissions: [submission, { status: "failed", studentId: null }],
      })),
    ]);
    expect(html).toContain("1 unmatched · 1 failed");
    expect(html).toContain("1 of 2 graded");
    expect(html).toMatch(/Quiz 5.*Other assignments.*No submissions/);
    expect(html).toContain('href="/assignments/5/submissions#submissions-list"');
    expect(html).toContain('href="/assignments/empty/submissions"');
  });

  it("guides a new instructor to the first assignment", async () => {
    const html = await renderOverview([]);
    expect(html).toContain("Create your first assignment");
    expect(html).not.toContain("Needs attention");
  });
});
