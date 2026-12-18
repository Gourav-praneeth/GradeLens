"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId, useRef, useState } from "react";
import { RailIcon, railIconFor } from "@/components/RailIcons";
import { courseWorkspaceNav, activeCourseSection } from "@/lib/nav";

export function CourseSidebar({
  course,
}: {
  course: { id: string; name: string; code: string | null; accent: string };
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [openPath, setOpenPath] = useState<string | null>(null);
  const mobileOpen = openPath === pathname;
  const mobileToggle = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const items = courseWorkspaceNav(course.id);
  const section = activeCourseSection(pathname, course.id);

  return (
    <aside className={`course-rail ${collapsed ? "is-collapsed" : ""}`} style={{ ["--course-accent" as string]: course.accent }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && mobileOpen) {
          setOpenPath(null);
          mobileToggle.current?.focus();
        }
      }}>
      <div className="course-rail-head">
          <div className="rail-course-name min-w-0">
            <p className="truncate font-semibold">{course.code || course.name}</p>
          </div>
        <button ref={mobileToggle} type="button" className="btn btn-ghost rail-mobile-toggle"
          aria-controls={menuId} aria-expanded={mobileOpen}
          onClick={() => setOpenPath(mobileOpen ? null : pathname)}>
          Course menu
        </button>
        <button
          type="button"
          className="rail-toggle"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => setCollapsed((value) => !value)}
        >
          <span className={collapsed ? "rail-chevron is-flipped" : "rail-chevron"}>
            <RailIcon name="panel" />
          </span>
        </button>
      </div>
      <div id={menuId} className={`course-rail-menu${mobileOpen ? " is-open" : ""}`}
        onClick={(event) => {
          if (mobileOpen && (event.target as Element).closest("a")) {
            setOpenPath(null);
            mobileToggle.current?.focus();
          }
        }}>
        <nav className="course-rail-nav" aria-label="Course">
          {items.course.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`rail-link${section === item.id ? " nav-item-active" : ""}`}
              title={item.label}
              aria-label={item.label}
              aria-current={section === item.id ? "page" : undefined}
            >
              <RailIcon name={railIconFor[item.id]} />
              <span className="rail-text">{item.label}</span>
            </Link>
          ))}
          <p className="rail-label">Course management</p>
          {items.management.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`rail-link${section === item.id ? " nav-item-active" : ""}`}
              title={item.label}
              aria-label={item.label}
              aria-current={section === item.id ? "page" : undefined}
            >
              <RailIcon name={railIconFor[item.id]} />
              <span className="rail-text">{item.label}</span>
            </Link>
          ))}
        </nav>
        <div className="course-rail-foot">
          <Link href="/help" className="rail-link" aria-label="Help / Documentation" title="Help / Documentation">
            <RailIcon name="help" />
            <span className="rail-text">Help / Documentation</span>
          </Link>
        </div>
      </div>
    </aside>
  );
}
