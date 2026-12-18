# Repository Guidelines

## Project Structure

GradeLens is a Next.js App Router application written in TypeScript. Pages and layouts live in `src/app/`, with HTTP handlers under `src/app/api/`. Put reusable React components in `src/components/` and shared grading, roster, Canvas, and export logic in `src/lib/`. Prisma schema and migrations live in `prisma/`. Keep static assets in `public/`, tests in `tests/`, and contributor and user documentation in `docs/`.

## Build, Test, and Development

- Use Node.js 20 (`.nvmrc`) and run `npm ci` to install locked dependencies and generate the Prisma client.
- Copy `.env.example` to `.env`, point it at a development PostgreSQL database, and apply existing migrations with `npx prisma migrate deploy`.
- `npm run dev` starts the app at `http://localhost:3000`. `npm run build` checks the production build.
- `npm test` runs Vitest once. `npm run test:watch` reruns tests during development. `npm run verify` runs ESLint and the full test suite.
- Use `npm run db:migrate` to create and apply a migration against a development database. Commit the migration with the schema change.

## Coding Style and Naming

Match nearby TypeScript and JSX. Use two-space indentation, double quotes, and semicolons. Use `PascalCase` for React components and their filenames, such as `RubricEditor.tsx`, and `camelCase` for helpers and functions. Follow Next.js conventions for `page.tsx`, `layout.tsx`, and `route.ts`. Use `@/` for imports from `src/` where it matches neighboring files. Run `npm run lint` before opening a PR.

## Testing Guidelines

Use Vitest with `*.test.ts` or `*.test.tsx` files under `tests/`. Follow the existing `tests/api/`, `tests/lib/`, and `tests/components/` layout. Cover changed behavior and regressions with focused tests. Keep deterministic tests independent of live model providers and production services. Use fictional fixtures from `docs/sample-work/` for manual walkthroughs.

## Mandatory Collaboration Workflow

Follow this lifecycle for every task, including documentation, maintenance, and configuration work. Keep the issue, the GradeLens Roadmap Project item, and the active-work table in `docs/COLLABORATION_PLAN.md` synchronized. Use the Project's closest existing equivalents for `Todo`, `In Progress`, `Blocked`, `In Review`, and `Done`. If permissions or missing configuration prevent an update, comment on the issue, report the blocker to the team, and do not silently skip it.

1. **Create or claim an issue.** Search open issues for the task. If none matches, create one with the goal, acceptance criteria, and dependencies. Assign exactly one owner and add it to the GradeLens Roadmap Project before changing files. Set both the Project item and collaboration-plan entry to `Todo` until work starts.
2. **Start assigned work.** Only begin implementation after the issue is assigned to you. Update the Project item and collaboration-plan entry to `In Progress`, including the issue, owner, dependencies, branch, and last-updated date. Branch from current `main` as `codex/<owner>/<issue>-<slug>`.
3. **Report dependencies immediately.** Add `Blocked by #<issue>` to the issue when another task prevents progress. Set both tracking locations to `Blocked`, identify any independent work that can continue, and notify the dependency owner with an `@mention`. Tell the teammate that this task is pending and what must happen to unblock it.
4. **Open the pull request.** When implementation and validation are complete, sync with `main`, push the task branch, and open a focused PR containing `Closes #<issue>`. Include the behavior change and verification results, then set both tracking locations to `In Review` and add the PR link to the collaboration plan.
5. **Request peer review.** Gourav-authored PRs request Dyuti's review; Dyuti-authored PRs request Gourav's review. The author cannot approve their own PR. Use GitHub's reviewer request and explicitly `@mention` the reviewer on the PR.
6. **Finish after merge.** After the PR is merged, set both tracking locations to `Done`, close the issue if GitHub did not close it automatically, add the merged PR link to the collaboration plan, and delete the merged branch.

Walk through the normal, blocked, review, and post-merge states whenever this workflow changes. For documentation-only changes, run available Markdown or link checks and `git diff --check`; note when application tests are not required.

## Commits and Pull Requests

Use short, imperative commit subjects such as `Document the GradeLens team collaboration plan`. Start one task branch per issue from current `main`, for example `codex/gourav/4-grade-validation`. Open a focused PR into `main`, link the issue, record `npm run verify` and `npm run build` results, and include screenshots or migration notes when relevant. Update `FEATURES.md` and applicable guides for user-facing changes. Get one peer approval before squash-merging. Keep credentials, local uploads, and student records out of Git.
