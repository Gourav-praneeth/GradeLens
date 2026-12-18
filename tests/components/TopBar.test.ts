import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { TopBar } from "@/components/TopBar";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams("q=CSE+230"),
}));

const user = {
  id: "user-1",
  email: "instructor@school.edu",
  name: "Instructor",
  emailVerified: true,
};

describe("TopBar", () => {
  it("uses the avatar menu as the account entry point", () => {
    const html = renderToStaticMarkup(createElement(TopBar, { user }));

    expect(html).not.toContain(">Settings</a>");
    expect(html).not.toContain('href="/account"');
    expect(html).toContain('aria-haspopup="menu"');
    expect(html).toContain('aria-label="Account menu for Instructor"');
  });

  it("shows the current dashboard query in the search box", () => {
    const html = renderToStaticMarkup(createElement(TopBar, { user, search: { action: "/" } }));
    expect(html).toContain('type="search"');
    expect(html).toContain('value="CSE 230"');
  });
});
