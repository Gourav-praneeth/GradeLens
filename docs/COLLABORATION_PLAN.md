# GradeLens Team Collaboration Plan

Gourav and Dyuti will work in parallel for four weeks to prepare GradeLens for an invite-only pilot. Each person owns implementation, tests, and documentation for their assigned work. Both review the other person’s pull requests and run the final pilot together with fictional coursework.

## What GradeLens already supports

- **Accounts and access.** Email/password accounts, instructor and TA permissions, course invitations, and email verification and password reset when email delivery is configured. Personal grading-provider keys and Canvas tokens are encrypted at rest.
- **Courses and rosters.** Course and staff management, student rosters, CSV imports, one-way Canvas roster sync, roster profiles, a gradebook, due-date sorting, and archived analytics.
- **Assignments and rubrics.** Create assignments with questions and official solutions from pasted text or text-based PDFs. Generate rubrics from the solutions and edit criteria, points, and full-credit descriptions before grading.
- **Submissions.** Upload PDF, TXT, or Markdown files or import submissions from Canvas. Match files to roster identities and manually resolve ambiguous or unmatched submissions.
- **Grading and review.** Grade one submission or run bounded bulk batches. Inspect per-criterion points, deduction explanations, evidence quotes, and class-wide consistency. Instructors can override scores with a reason.
- **Exports and operations.** GradeLens, Canvas, and Gradescope CSVs, private in-app feedback, in-app help, and automated lint and tests. The production stack uses Render, Neon PostgreSQL, and S3-compatible object storage.

Bulk grading runs in request-bound batches today. Durable jobs, complete rubric and grading history, calibration, broader request protections, and handwriting or scan OCR remain open. AI grades are drafts and require human review before export. See [the feature inventory](../FEATURES.md) and [the testing guide](TESTING.md).

## Gourav’s work

1. **Strict grading validation.** Reject the whole model response if any criterion score is missing, duplicated, unknown, non-finite, outside the criterion’s range, or missing a rationale. An invalid draft must leave any existing grade intact and surface a retryable grading error. Normalize quotes against extracted student text and flag unverifiable evidence for mandatory human review. Test malformed output and confirm that instruction-like text in a fictional submission is treated as evidence.
2. **Responsive grading workspace.** Replace the full sidebar below 900 px with an accessible menu. Check keyboard operation, accessible names, focus on open and close, and reduced motion. Remove the disabled Alerts and unfinished announcements controls. Make unresolved matches, failed grades, and unverified evidence easy to find and act on. Verify at 390, 768, and 1440 px.

## Dyuti’s work

1. **Grading audit trail.** Record the provider, model, prompt version, timestamps, latency, status, and raw structured response for each run. Link new grades to their run and record score overrides in append-only events with the previous score, new score, reason, actor, and timestamp. Add a course-scoped reviewer history panel. Cover successful and failed runs, regrades, and successive overrides. Keep raw responses out of application logs and GitHub artifacts.
2. **Request and upload hardening.** Add same-origin checks for cookie-authenticated mutations and production security headers. Bound request rates for authentication, grading, uploads, feedback, and Canvas sync. Check file count, aggregate size, type and file signatures where applicable, and malformed documents. Test authorization, origin checks, rate limits, and rejected uploads with synthetic fixtures. Document what grading providers receive and the current retention and deletion behavior.

## Four-week merge schedule

| Week | Gourav | Dyuti | Integration point |
| --- | --- | --- | --- |
| 1 | Merge strict grading validation. | Merge headers and same-origin checks in a separate PR. | Agree on evidence status and failure handling before Dyuti builds on the grading path. |
| 2 | Merge responsive navigation. | Sync with `main` after validation lands, then merge the schema and grading audit work. | Dyuti owns this milestone’s Prisma migration. Apply it to a development database and check that existing grades still load. |
| 3 | Surface review actions and finish grading regression and accessibility checks. | Finish the history panel, rate limits, upload checks, and privacy notes. | Dyuti merges the history panel before Gourav updates shared grading-detail UI. Run the instructor and TA workflows on the combined build. |
| 4 | Lead the keyboard and responsive walkthrough, then fix grading and UX issues. | Lead the audit, authorization, and upload verification, then fix issues in those areas. | Run a fictional-data pilot together, resolve release blockers, and identify the release-candidate commit. |

## Active work

Keep this table synchronized with the GradeLens Roadmap Project whenever work starts, becomes blocked, enters review, or is merged. Use `Todo`, `In Progress`, `Blocked`, `In Review`, or `Done`; link the task branch while work is active and replace it with the PR when review begins.

| Issue | Owner | Status | Dependencies | Branch or PR | Last updated |
| --- | --- | --- | --- | --- | --- |
| [#5 — Responsive grading workspace](https://github.com/Gourav-praneeth/GradeLens/issues/5) | Gourav | In Review | Coordinate with #2 and #10 | [PR #17](https://github.com/Gourav-praneeth/GradeLens/pull/17) | 2026-12-17 |
| [#7 — Simplify course views and remove placeholders](https://github.com/Gourav-praneeth/GradeLens/issues/7) | Gourav | In Review | #5 | [PR #17](https://github.com/Gourav-praneeth/GradeLens/pull/17) | 2026-12-17 |
| [#12 — Detect handwritten submissions and score them 0](https://github.com/Gourav-praneeth/GradeLens/issues/12) | Dyuti | In Review | None | [PR #18](https://github.com/Gourav-praneeth/GradeLens/pull/18) | 2026-12-18 |
| [#15 — Document the issue-to-PR collaboration workflow](https://github.com/Gourav-praneeth/GradeLens/issues/15) | Gourav | In Review | None | [PR #16](https://github.com/Gourav-praneeth/GradeLens/pull/16) | 2026-12-14 |

## GitHub workflow

1. **Set up the repository.** Gourav confirms Dyuti has collaborator access and configures `main` protection for pull requests, one peer approval, and passing verification and build checks. Both push work to feature branches.
2. **Assign the work.** Every task starts with an issue containing its goal, acceptance criteria, and dependencies. Assign exactly one owner, add the issue to the GradeLens Roadmap Project, and record it in the active-work table as `Todo` before changing files.
3. **Start assigned work.** The owner moves both tracking records to `In Progress` and branches from current `main`, using a name such as `codex/gourav/12-grade-validation` or `codex/dyuti/13-request-origin`. Work in separate checkouts with separate development databases and local uploads. Start from `.env.example` and keep credentials and student work out of Git.
4. **Report blocked work.** Add `Blocked by #<issue>` to the task, move both tracking records to `Blocked`, and `@mention` the dependency owner with what must happen next. Resume `In Progress` only after the dependency is resolved.
5. **Open a small pull request.** Link the issue with `Closes #<issue>`, describe the behavior change, and include verification results. Add relevant tests and update `FEATURES.md` and user documentation for user-facing changes. Add migration instructions or screenshots when relevant. Move both tracking records to `In Review` and add the PR link to the active-work table.
6. **Request peer review.** Use GitHub’s reviewer request and explicitly `@mention` the reviewer on the PR. Dyuti reviews Gourav’s PRs and Gourav reviews Dyuti’s; authors do not approve their own work.
7. **Review and merge.** Sync with `main` before requesting review. Run `npm run verify` and `npm run build` on the updated branch. Squash-merge once checks and review pass, then move both tracking records to `Done`, close the issue if necessary, record the merged PR, and delete the branch. Follow the merge schedule for shared grading and Prisma files so `main` stays deployable after each PR.

If permissions or Project configuration prevent a required update, comment on the issue and notify the team instead of silently skipping the workflow step.

## Release candidate checklist

- Invalid model output leaves an existing grade unchanged and creates no penalty. Unverifiable evidence is visible and sent to human review. Review every pilot grade before exporting it.
- New grades can be traced to their grading runs. Repeated overrides show the actor, time, reason, and score changes in order. Existing grades still load after the migration.
- Unauthorized or cross-origin mutations are rejected, rate limits return a clear error, and invalid or oversized uploads are rejected. Valid instructor and TA workflows still work.
- Course and grading screens are usable at the three target widths. A keyboard user can open and close navigation, resolve a match, inspect a grade, and reach export with visible focus.
- Both teammates complete the fictional-data walkthrough from course setup through CSV export. `npm run verify` and `npm run build` pass on the release-candidate commit. The planning baseline was 44 test files and 164 passing tests.

Use fictional data by default for development and the pilot. Any use of actual coursework requires institutional approval. Use the existing Next.js, Prisma, PostgreSQL, object storage, and Render setup.

## Prioritized backlog

Assign these items after reviewing the pilot results.

1. Complete rubric and submission versioning.
2. Add durable grading jobs with retry, cancellation, and restart recovery.
3. Build calibration with human-scored example submissions and a grading accuracy test suite.
4. Add retention controls, complete deletion of stored files, and test backup restoration.
5. Add blind grading, a comment bank, student reports, and regrade requests.
6. Support scans and handwriting through OCR.
