import { describe, expect, it } from "vitest";
import { activeCourseSection, courseWorkspaceNav } from "@/lib/nav";

describe("nav", () => {
  it("keeps archived views out of the course rail and highlights settings for their direct links", () => {
    const { course, management } = courseWorkspaceNav("abc");
    expect([...course, ...management].map(({ id }) => id)).not.toContain("calendar");
    expect([...course, ...management].map(({ id }) => id)).not.toContain("analytics");
    expect(activeCourseSection("/courses/abc/analytics", "abc")).toBe("settings");
  });

  it("keeps Assignments active throughout grading", () => {
    for (const path of ["", "/submissions", "/submissions/paper", "/review"]) {
      expect(activeCourseSection(`/assignments/a${path}`, "abc")).toBe("assignments");
    }
  });
});
