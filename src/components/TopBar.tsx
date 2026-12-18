"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { BrandMark } from "./BrandMark";
import { UserMenu } from "./UserMenu";
import type { AuthUser } from "@/lib/auth";

type CourseSearchProps = { action: string; placeholder?: string };

function CourseSearch({ action, placeholder = "Search courses" }: CourseSearchProps) {
  const pathname = usePathname();
  const params = useSearchParams();
  const query = pathname === action ? params.get("q") ?? "" : "";

  return (
    <form action={action} className="topbar-search" role="search">
      <label className="sr-only" htmlFor="course-search">Search courses</label>
      <input
        key={query}
        type="search"
        id="course-search"
        className="field"
        name="q"
        defaultValue={query}
        placeholder={placeholder}
      />
    </form>
  );
}

export function TopBar({
  user,
  isAdmin = false,
  search,
}: {
  user: AuthUser;
  isAdmin?: boolean;
  search?: CourseSearchProps;
}) {
  return (
    <header className="topbar">
      <BrandMark />
      {search ? <CourseSearch {...search} /> : <div className="topbar-search" />}
      <div className="topbar-actions">
        <UserMenu user={user} isAdmin={isAdmin} />
      </div>
    </header>
  );
}
