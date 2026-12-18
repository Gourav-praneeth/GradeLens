# GradeLens MVP review

The primary workflow is to set up a course, bring in work, confirm student matches, grade against a rubric, review evidence, correct mistakes, and export scores. These recommendations come from the repository and its product roadmap. No usage telemetry or instructor interviews were available for this review.

## Implemented changes

| Item | Decision |
| --- | --- |
| Legacy navigation | Removed the unused AppSidebar and SidebarNav components and their helpers. Account retains its logout control. |
| Duplicate account controls | The avatar menu holds Account, Feedback, the admin Inbox and Sign out. Help stays in the course rail. |
| Calendar | Replaced the due-date list with sorting in Assignments. Existing calendar links check course access and redirect to the sorted view. |
| Course Analytics | Kept under Course settings → Archived views pending pilot feedback on cross-assignment reporting. |
| CSV buttons | Added a single Export menu for GradeLens, Canvas and Gradescope downloads. |
| Course settings API key panel | Replaced the panel with a link to the personal grading key in Account. |

## Keep in the MVP

Keep roster matching and ambiguity checks, rubric editing and fractional scores, evidence and deductions, documented overrides, retries, TA permissions, and exports. These controls protect grading accuracy and let teaching staff finish a real grading run. Keep assignment Review even if course-wide Analytics is retired.

## Pilot check

Ask an instructor and a TA to find a course, resolve an unmatched upload, retry a failure, inspect an awarded score and export grades. Record where they hesitate, which navigation route they use, and whether they need a cross-assignment distribution or a due-date list. Use that evidence to decide the conditional cuts.
