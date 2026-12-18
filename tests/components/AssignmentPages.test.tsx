import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import Review from "@/app/assignments/[id]/review/page";
import Submissions from "@/app/assignments/[id]/submissions/page";
import Assignments from "@/app/courses/[id]/assignments/page";
import Calendar from "@/app/courses/[id]/calendar/page";
import { AssignmentHeader } from "@/components/AssignmentHeader";
import { verifyEvidenceQuote } from "@/lib/rubricDraft";
import { RubricEditor } from "@/components/RubricEditor";

const { findAssignment, findCourse, membership } = vi.hoisted(() => ({
  findAssignment: vi.fn(),
  findCourse: vi.fn(),
  membership: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: { assignment: { findUnique: findAssignment }, course: { findUnique: findCourse } },
}));
vi.mock("@/lib/auth", () => ({ getCurrentUser: () => ({ id: "teacher" }) }));
vi.mock("@/lib/access", () => ({ getCourseMembership: membership }));
vi.mock("@/lib/pageAuth", () => ({
  requirePageUser: () => ({ id: "teacher" }),
  requirePageAssignment: () => true,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({}),
  redirect: (url: string) => { throw new Error(url); },
  notFound: () => { throw new Error("not found"); },
}));

const assignment = { id: "lab", title: "Cache analysis", courseId: "cs", rubric: {} };
const params = Promise.resolve({ id: "lab" });
const courseParams = Promise.resolve({ id: "cs" });
const paper = {
  id: "one", studentId: "a", studentLabel: "Casey", originalName: "casey.txt",
  matchStatus: "matched", status: "uploaded", extractedText: "An answer",
};

describe("Assignment navigation", () => {
  it("links back to the course and keeps three downloads under one disclosure", () => {
    const html = renderToStaticMarkup(<AssignmentHeader assignment={assignment} current="review" />);
    expect(html).toContain('href="/courses/cs/assignments"');
    expect(html).toMatch(/<summary[^>]*>Export.*GradeLens CSV.*Canvas CSV.*Gradescope CSV.*<\/details>/);
    for (const suffix of ["", "?format=canvas", "?format=gradescope"]) {
      expect(html).toContain(`href="/api/assignments/lab/export${suffix}"`);
    }
  });

  it("checks access before redirecting calendar bookmarks", async () => {
    membership.mockResolvedValueOnce(null).mockResolvedValueOnce({ role: "ta" });
    await expect(Calendar({ params: courseParams })).rejects.toThrow("not found");
    await expect(Calendar({ params: courseParams })).rejects.toThrow("/courses/cs/assignments?sort=due");
  });

  it("sorts by due date with undated work last and preserves newest first by default", async () => {
    membership.mockResolvedValue({ role: "ta" });
    findCourse.mockResolvedValue({ id: "cs", assignments: [] });
    for (const sort of ["due", undefined]) {
      await Assignments({ params: courseParams, searchParams: Promise.resolve({ sort }) });
      expect(findCourse.mock.lastCall?.[0].include.assignments.orderBy).toEqual(sort
        ? [{ dueAt: { sort: "asc", nulls: "last" } }, { title: "asc" }]
        : { createdAt: "desc" });
    }
  });
});

describe("Grading workflow", () => {
  it("recognizes quoted evidence across line breaks and rejects missing text", () => {
    expect(verifyEvidenceQuote("cache\nhit rate", "cache hit rate")).toBe(true);
    expect(verifyEvidenceQuote("cache hit rate", "cache miss rate")).toBe(false);
    expect(verifyEvidenceQuote("cache hit rate", "  ")).toBe(false);
  });

  it("warns about both operations that clear saved grades", () => {
    const html = renderToStaticMarkup(<RubricEditor assignmentId="lab" initialCriteria={[]} hasGrades />);
    expect(html).toContain("Saving or regenerating clears all grades and overrides");
  });

  it("prioritizes problems and counts only eligible papers for bulk grading", async () => {
    findAssignment.mockResolvedValueOnce({ ...assignment, submissions: [
      paper,
      { ...paper, id: "two", studentLabel: "Scan", extractedText: "" },
      { ...paper, id: "three", studentLabel: "Unknown", studentId: null },
      { ...paper, id: "four", studentLabel: "Retry", status: "failed" },
      { ...paper, id: "five", studentLabel: "Busy", status: "grading" },
    ] });
    const html = renderToStaticMarkup(await Submissions({ params }));
    expect(html).toContain("2 ready to grade");
    expect(html).toMatch(/Unknown.*Scan.*Retry.*Casey/);
    expect(html).toContain("1 unmatched · 1 without text · 1 failed");
  });

  it("shows handwritten papers as ready to score 0 and then as scored 0", async () => {
    const flagged = { handwrittenReason: "The PDF has no selectable text.", handwrittenClearedAt: null };
    findAssignment.mockResolvedValueOnce({ ...assignment, submissions: [
      { ...paper, id: "two", studentLabel: "Pending", extractedText: "", ...flagged },
      {
        ...paper, id: "three", studentLabel: "Zeroed", extractedText: "", status: "handwritten", ...flagged,
        gradeResult: { totalAwarded: 0, totalPossible: 5 },
      },
      { ...paper, id: "four", studentLabel: "Cleared", ...flagged, handwrittenClearedAt: new Date() },
    ] });
    const html = renderToStaticMarkup(await Submissions({ params }));
    expect(html).toContain("2 ready to grade");
    expect(html).toContain("Handwritten — scored 0");
    expect(html).toMatch(/Pending.*Handwritten</);
    expect(html).toContain("2 handwritten");
    expect(html).not.toContain("without text");
  });

  it("exposes the first upload and disables grading on an empty assignment", async () => {
    findAssignment.mockResolvedValueOnce({ ...assignment, submissions: [] });
    const html = renderToStaticMarkup(await Submissions({ params }));
    expect(html).toMatch(/<details[^>]*open=""[^>]*><summary[^>]*>Upload files/);
    expect(html).toMatch(/disabled="">Grade ungraded/);
  });

  it("shows a single graded paper without claiming a comparison and links to the exact criterion", async () => {
    const score = {
      criterionId: "rate", criterion: { label: "Hit rate", maxPoints: 5 },
      pointsAwarded: 3, deductionReason: "Wrong denominator",
    };
    findAssignment.mockResolvedValueOnce({ ...assignment, submissions: [
      { ...paper, gradeResult: { totalAwarded: 3, totalPossible: 5, scores: [score] } },
    ] });
    const html = renderToStaticMarkup(await Review({ params }));
    expect(html).toContain("Single case");
    expect(html).toContain("/assignments/lab/submissions/one#criterion-rate");
    expect(html).toContain("Grade at least two submissions");
    expect(html).not.toContain("Same mark");
  });
});
