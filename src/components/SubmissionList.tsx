"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";
import { SubmissionMatchForm } from "@/components/SubmissionPanel";

type Paper = {
  id: string;
  name: string;
  file: string;
  status: string;
  score: string | null;
  needsMatch: boolean;
  warning: string | null;
  handwritten: boolean;
  ready: boolean;
};

function needsAttention(paper: Paper) {
  return paper.needsMatch || Boolean(paper.warning) || paper.handwritten || paper.status === "Failed";
}

export function SubmissionList({ assignmentId, papers, roster }: {
  assignmentId: string;
  papers: Paper[];
  roster: ComponentProps<typeof SubmissionMatchForm>["roster"];
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const query = search.trim().toLowerCase();
  const visible = papers.filter((paper) => {
    if (filter === "attention" && !needsAttention(paper)) return false;
    if (filter === "ready" && !paper.ready) return false;
    if (filter === "graded" && !paper.score) return false;
    return `${paper.name} ${paper.file}`.toLowerCase().includes(query);
  });

  return (
    <section id="submissions-list" className="card px-4 sm:px-5" aria-label="Submission list">
      <div className="flex flex-wrap items-center justify-between gap-3 py-4">
        <h2 className="font-semibold" aria-live="polite">Submissions ({visible.length})</h2>
        {papers.length > 0 && (
          <div className="grid w-full min-w-0 gap-2 text-sm sm:w-auto sm:grid-cols-[14rem_12rem]">
            <input
              type="search" className="field min-w-0" placeholder="Find student or file"
              aria-label="Find student or file" value={search} onChange={(event) => setSearch(event.target.value)}
            />
            <select className="field min-w-0" aria-label="Filter submissions" value={filter}
              onChange={(event) => setFilter(event.target.value)}>
              <option value="all">All submissions</option>
              <option value="attention">Needs attention</option>
              <option value="ready">Ready to grade</option>
              <option value="graded">Graded</option>
            </select>
          </div>
        )}
      </div>
      {!papers.length ? (
        <p className="border-t border-line py-6 text-sm text-muted">Upload files or import from Canvas to start grading.</p>
      ) : !visible.length ? (
        <div className="border-t border-line py-5 text-sm">
          No matching submissions.{" "}
          <button className="cursor-pointer underline" type="button" onClick={() => { setSearch(""); setFilter("all"); }}>
            Clear filters
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-line border-t border-line">
          {visible.map((paper) => (
            <li key={paper.id} className="paper-row">
              <div className="min-w-0 [overflow-wrap:anywhere]">
                <h3 className="font-medium">{paper.name}</h3>
                <p className="mt-1 text-sm text-muted">{paper.file}</p>
                {paper.warning && <p className="mt-1 text-sm text-pen">{paper.warning}</p>}
                {paper.needsMatch && (
                  <SubmissionMatchForm assignmentId={assignmentId} submissionId={paper.id} roster={roster} />
                )}
              </div>
              <span className={needsAttention(paper) ? "status status-bad" : paper.score ? "status status-ok" : "status"}>
                {paper.needsMatch ? "Needs match" : paper.warning ? "No text" : paper.status}
              </span>
              <span className="text-right text-sm tabular-nums">{paper.score ?? "—"}</span>
              <Link href={`/assignments/${assignmentId}/submissions/${paper.id}`} className="btn btn-ghost">
                Open<span className="sr-only"> {paper.file} for {paper.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
