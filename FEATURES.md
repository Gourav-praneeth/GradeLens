# GradeLens features

Living list of what is built and what should come next. Update this file whenever a feature ships or a strong idea appears.

## Shipped

- Create an assignment with a title inside a course
- Upload or paste assignment questions (PDF or text)
- Upload or paste official solutions (PDF or text)
- Extract text from PDFs, preserve Unicode scientific-notation exponents, and warn when a file has no extractable text
- Generate a rubric from the official solutions
- Edit rubric criteria, point values, and full-credit descriptions
- Upload student submissions as PDF or text
- Import Canvas assignment submissions by exact Canvas user identity
- Bulk-match uploads primarily by SIS login, with Canvas ID, student ID, email, manifest, and unique roster-name prefixes such as `DiegoKury_Assignment1.pdf`
- Review ambiguous or unmatched files before bulk grading
- Grade one submission or all ungraded submissions in bounded, concurrent batches that stay within hosting request limits
- Math-aware grading instructions require independent verification, accept equivalent formulas, and account for flattened PDF superscripts before deducting points
- Show total score, per-criterion marks, and an explanation for every deduction
- Quote evidence from the student work next to each mark
- Course navigation with assignment tabs for setup, submissions and review
- Rubric generation uses point values stated on the questions
- Instructor override of any criterion score, with a required note
- Re-run grading on a single submission after rubric edits
- Export the assignment roster as CSV (student, score, per-criterion)
- Stronger empty and error states when PDFs are scans or the model is unavailable
- Instructor accounts (email and password)
- Courses as first-class objects, with a roster of student names
- Import generic or Canvas gradebook rosters from CSV, preserving Canvas ID and SIS Login ID separately
- One-way Canvas roster sync with encrypted instructor tokens and non-destructive enrollment updates
- Shared TA access on the same course and assignments
- Submission names match the course roster when filenames look like student names
- Class-wide review of similar deductions and a score distribution, with honest single-case labels and a warning that automated grouping cannot replace human review
- Export for Canvas and Gradescope in addition to the GradeLens roster CSV
- Searchable dashboard separates active and archived courses with direct links to each roster and assignment list
- Course overview shows saved grades out of received submissions for each assignment and puts every assignment with matching issues or grading failures first
- Gradebook and roster profiles, with course analytics under Course settings → Archived views
- Sort assignments by due date or creation date. Legacy calendar links open the due-date view
- Search submissions by student or file and filter by attention, grading eligibility or saved grade
- Review score distributions and jump from a deduction to the corresponding criterion beside the student work
- One Export menu for GradeLens, Canvas and Gradescope CSV files
- Confirm rubric replacement when saved grades exist. Both saving and regenerating clear grades and overrides
- Login branding, remember me, stale-session recovery, email verification, and password reset by email
- Production hosting with Neon PostgreSQL and S3-compatible object storage, plus invite-only signup on a public URL
- Personal Groq, OpenAI, or Anthropic API keys in Account settings (encrypted at rest; server .env is a fallback)
- In-app feedback: instructors send a private note; only the configured site admin (or first-account fallback) can read the inbox
- Deterministic lint and test gate blocks deployments before production when verification fails
- Dashboard role labels distinguish course instructors from TAs and use one clear Add course action
- Semester dropdown and high-contrast named colors make course offerings consistent and easy to distinguish
- Complete in-app field guide explains every account, course, roster, assignment, rubric, grading, feedback, and export control
- Maintained user guide documents instructor and grader onboarding, invite behavior, and every shipped workflow
- Single Account entry keeps user settings distinct from Course settings, and Help works both signed in and signed out
- Handwritten and scanned submissions are detected on upload, scored 0 without a model call, and marked **Handwritten — scored 0**; graders can clear a wrong flag and grade normally

## Later

- Grading handwritten and scanned work through OCR (today it is scored 0)

## Ideas

Additions that would make a real autograder useful in a course:

- **Rubric versioning** — keep the rubric that produced each grade when criteria change mid-stack
- **Gold-submission calibration** — grade a few known papers first and lock the style before the rest of the class
- **Regrade requests** — student-facing note + instructor accept/reject
- **Similarity flags** — warn when two submissions share unusual phrasing (not a plagiarism verdict)
- **Partial-credit ladders** — each criterion lists 0 / half / full with example answers
- **Question grouping** — nest criteria under Q1, Q2 so a 50-point exam stays readable
- **Blind grading mode** — hide student labels until marks are saved
- **Comment bank** — reuse frequent deduction notes across the stack
- **Late / completeness checks** — flag missing pages or unanswered questions before scoring
- **Code assignments** — compile/run hidden tests, then explain failing cases in prose
- **Audit trail** — who changed a score and when
- **Announcement of cutoffs** — preview letter-grade distribution before release
- **Release to students** — share the marked booklet without the official solution
