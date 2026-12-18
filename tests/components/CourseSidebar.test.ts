import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/courses/course-1",
}));

import { CourseSidebar } from "@/components/CourseSidebar";

const course = {
  id: "course-1",
  name: "Computer Organization",
  code: "CSE 230",
  accent: "#123456",
};

describe("CourseSidebar", () => {
  it("keeps help and course links while leaving account actions to the avatar menu", () => {
    const html = renderToStaticMarkup(createElement(CourseSidebar, { course }));
    expect(html).toContain('href="/help"');
    expect(html).toContain('href="/courses/course-1/assignments"');
    expect(html).toContain('href="/courses/course-1/settings"');
    expect(html).not.toContain('href="/feedback"');
    expect(html).not.toContain('href="/account"');
    expect(html).not.toContain('href="/admin/feedback"');
    expect(html).not.toContain("Sign out");
  });
});
