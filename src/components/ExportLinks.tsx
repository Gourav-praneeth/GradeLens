"use client";

import { useEffect, useRef } from "react";

export function ExportLinks({ assignmentId }: { assignmentId: string }) {
  const base = `/api/assignments/${assignmentId}/export`;
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    function closeOutside(event: Event) {
      const element = menu.current;
      if (element?.open && event.target instanceof Node && !element.contains(event.target)) {
        element.open = false;
      }
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
    };
  }, []);

  return (
    <details
      className="relative"
      ref={menu}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.currentTarget.open = false;
          event.currentTarget.querySelector("summary")?.focus();
        }
      }}
    >
      <summary className="btn btn-ghost">
        Export
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.5" fill="none" />
        </svg>
      </summary>
      <div className="user-menu-panel" onClick={() => {
        if (menu.current) menu.current.open = false;
      }}>
        <a href={base} className="nav-item">GradeLens CSV</a>
        <a href={`${base}?format=canvas`} className="nav-item">Canvas CSV</a>
        <a href={`${base}?format=gradescope`} className="nav-item">Gradescope CSV</a>
      </div>
    </details>
  );
}
