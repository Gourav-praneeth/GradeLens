# Testing and using GradeLens

This guide walks through every shipped feature the way a TA or instructor would use it. Sample files live in [`sample-work/`](sample-work/).

You need a running local server and at least one LLM key. See the project [README](../README.md) for setup.

## Before you start

1. `npm install`, copy `.env.example` to `.env`. Optionally set `GROQ_API_KEY` (or Anthropic / OpenAI) as a fallback. You can also save a personal key under **Account** after signup.
2. `npx prisma migrate deploy` then `npm run dev`.
3. Open [http://localhost:3000](http://localhost:3000). You should be redirected to **Sign in**.

`npm test` runs the fast unit and authorization tests. `npm run verify` runs lint plus every test and is the same gate used by the production Docker build. These checks are local and deterministic: they do not call an LLM or consume API tokens.

**Limits to keep in mind**

- Files must be PDF or `.txt` / `.md`, max 10 MB.
- Only typed work is graded. Handwritten and scanned submissions score 0 unless a grader clears the flag.
- Rubric generation and grading call the LLM and can take 10–60 seconds.

---

## 1. Accounts and sign-in

### Sign up

1. Open `/signup`.
2. Enter a name, a valid email, and a password of at least 8 characters.
3. You land on the courses dashboard. If email sending is configured, you first land on **Check your email** and must open the verification link.

**Checks**

- Short password or invalid email shows an error and you stay on signup.
- Duplicate email: “An account with that email already exists.”
- Logged-in visits to `/login` or `/signup` redirect home.
- Logged-out visits to `/` or `/courses` redirect to login.
- On a production deploy, a second uninvited signup is rejected unless `SIGNUP_INVITE` or `ALLOW_SIGNUP=true` is set. Invited TA emails still work.
- With `RESEND_API_KEY` set, an unverified account cannot sign in until the email link is used.

`SIGNUP_INVITE` is an optional deployment-wide fallback code; GradeLens does not generate per-user codes. The recommended grader onboarding flow is to invite the grader's exact email under **Course → Staff**. That pending invitation authorizes signup with no code, even when outbound email is not configured.

### Log in and log out

1. Log out, then sign in at `/login` with the same email and password.
2. Confirm you return to the assignment list.

### Forgot password

1. Open **Forgot password?** on the sign-in page.
2. If email is configured, enter your address and **Send reset link**.
3. Open the message, choose a new password of at least 8 characters, then sign in.

If email is not configured, the page explains that this server cannot send mail.

### Personal grading API key

1. Open the user menu → **Account**. There should be no duplicate global Settings link.
2. Under **Grading API key**, choose Groq (or OpenAI / Anthropic), paste a key, and **Save API key**.
3. The page should show a masked hint such as `••••abcd`, never the full key.
4. **Course settings** has a link to the same form; it remains separate because it controls the selected course.

**Checks**

- Saving with an empty key is rejected.
- **Remove key** clears the personal key. If `.env` still has a key, grading can use that fallback.
- A second instructor’s key is stored on their account only.

### Personal Canvas connection

1. In Canvas, open **Account → Settings → Approved Integrations** and create an access token.
2. In GradeLens, open **Account → Canvas connection**.
3. Enter the institution URL, such as `https://school.instructure.com`, paste the token, then **Verify and save**.
4. Confirm the page shows the normalized institution URL and only a masked token hint.

**Checks**

- HTTP, localhost, and private-network Canvas URLs are rejected.
- An invalid or unauthorized token is not saved.
- **Remove connection** clears the personal Canvas credentials.

### Feedback

1. Open the avatar menu and choose **Feedback**.
2. Describe the issue (at least 10 characters) and **Send feedback**. Other users never see that note.
3. **Feedback** is visible to every signed-in user so they can submit a note; only the site admin sees **Inbox**.
4. When `FEEDBACK_ADMIN_EMAIL` is configured, only that account can open **Inbox** / `/admin/feedback` and mark items done. If it is unset, the first GradeLens account is the fallback admin.

---

## 2. Courses, roster, and TAs

### Create a course

1. On the Courses dashboard, select the single **Add course** action.
2. Name: `Computer Organization`. Code: `CSE230` (code is optional).
3. Choose `Fall 2026` from the semester dropdown and select a named course color.
4. Submit. You should be on the course page as **Instructor**.

The course appears on the dashboard.

**Checks**

- The dashboard identifies your role as **Instructor** and course cards carry an Instructor or TA badge.
- Course colors have clearly different hues and appear as a stripe at the top of each card and course-rail marker.
- Search by semester and clear the search. Check that active courses precede archived courses and that the student and assignment counts open their respective pages.
- On the overview, verify that every flagged assignment appears first and that Resolve opens the submission list. Compare the graded count with Assignments.
- Open the account menu, press Escape, and check that focus returns to the avatar. Reopen it and click outside to dismiss.
- The empty dashboard never shows two Add course buttons.

### Roster

On the course page, add students individually or open **Roster** and upload a CSV. Email is optional but is used in Canvas / Gradescope CSV export.

| Name        | Email (optional)     |
|-------------|----------------------|
| Alex Chen   | alex@school.edu      |
| Jordan Lee  | jordan@school.edu    |
| Sam Patel   | sam@school.edu       |

For CSV import, upload a file with `Last Name,First Name,Student ID` headers. `Email` is optional. Confirm that a row such as `Chen,Alex,123456` appears as **Alex Chen** with ID **123456**.

For a Canvas gradebook export, use `Student,ID,SIS Login ID,Section`. Confirm that:

- `"Abdelmalak, Marina",894602,mabdelm5,77228` displays as **Marina Abdelmalak**.
- **894602** appears under Canvas ID, not Student ID.
- **mabdelm5** appears under SIS Login.
- The `Points Possible` row is skipped.
- Importing the same file again updates the same Canvas-identified students instead of adding duplicates.

**Checks**

- Names show in the roster list.
- CSV imports preserve student IDs and optional emails.
- Canvas CSV imports preserve Canvas ID and SIS Login ID as separate identifiers.
- **Remove** drops a student from the roster (existing submissions keep their display name).

### Canvas roster sync

This requires the personal Canvas connection above and a Canvas course containing active student enrollments.

1. Open **Roster → Canvas roster sync**.
2. Enter the number after `/courses/` in the Canvas course URL and select **Sync Canvas roster**.
3. Confirm the result reports added, updated, unchanged, and inactive counts.
4. Change a Canvas student's name or email and sync again; the GradeLens row should update without duplicating it.
5. Conclude a Canvas enrollment and sync again; that Canvas-managed student should become **Inactive**.

**Checks**

- SIS ID is stored as the GradeLens student ID when Canvas provides it.
- Canvas `login_id` is stored separately as the SIS login for submission matching.
- Canvas user ID, then SIS ID, then email are used to match existing students.
- Manual and CSV students are never marked inactive by Canvas sync.
- Inactive students retain profiles, submissions, and grades.
- A zero-student response makes no roster changes.

### Shared TA access

You need a second browser (or a private window) for this.

1. As the instructor, under **Teaching staff**, invite `ta@school.edu`.
2. The row should say **Invite pending**.
3. In the other browser, sign up as that email (name + password ≥ 8 characters).
4. The TA should see `CSE230` in the sidebar and can open the same assignments.
5. On the course page the TA sees “You are a TA” and **cannot** add or remove TAs.
6. As instructor, you can **Remove** a TA or a pending invite.

If the TA already has an account before you invite them, inviting that email adds them immediately (“TA added to the course”) instead of pending.

---

## 3. Create an assignment

From the course overview or Assignments, select **Create assignment**.

1. Title: `Assignment 1`.
2. Course: `CSE230`.
3. Questions: paste or attach [`sample-work/questions.txt`](sample-work/questions.txt).
4. Official solutions: paste or attach [`sample-work/solutions.txt`](sample-work/solutions.txt).
5. **Create assignment**.

You should see the overview: questions and solutions side by side, and an empty rubric.

**Other ways to test**

- Paste text instead of files.
- Attach a text-based PDF of the same content.
- Leave questions or solutions empty → create should fail with a request to add them.
- A scan PDF with no selectable text should fail (or warn) instead of creating a blank assignment.

Sidebar: with the assignment open you get **Overview**, **Submissions**, and **Review**. The same three tabs appear as **Assignment / Submissions / Review** on the page.

---

## 4. Rubric

On the assignment overview:

1. Click **Generate rubric**. Wait for the model.
2. You should get one criterion per stated part, using the point values on the questions:

   - Q1 (a) — 0.5
   - Q1 (b) — 1.5
   - Q2 (a) — 0.5
   - Q2 (b) — 0.5
   - Total **3 pts** (not rounded up to 10 or 100)

3. Edit a label or full-credit description if it looks off. You can **Add criterion** or **Remove criterion**.
4. **Save rubric**. Reopen the assignment and verify your edits.

Generation saves immediately. Check that **Go to submissions** appears and that manually edited criteria persist after saving.

With fictional graded submissions, cancel both Save and Regenerate. Confirm the scores and overrides remain. Accepting either action replaces the rubric and clears grades and overrides.

---

## 5. Submissions

Open **Submissions**. Verify the first upload form is expanded. After adding papers, test student search, filename search, the status filters and Clear filters. Check that the bulk grading count stays independent of the filtered list.

### Upload and roster matching

Leave **Student on roster** as “Match from filename” and upload all three files at once:

- [`sample-work/alex-chen.txt`](sample-work/alex-chen.txt)
- [`sample-work/jordan-lee.txt`](sample-work/jordan-lee.txt)
- [`sample-work/sam-patel.txt`](sample-work/sam-patel.txt)

Filenames like `alex-chen.txt` or `Alex_Chen.pdf` match roster names (hyphens, underscores, and extension are ignored). A unique full name at the beginning also matches when an assignment suffix follows, such as `DiegoKury_Assignment1.pdf` or `Julio_Rios_Razo_assignment1.pdf`.
For a deterministic institutional match, use `SIS_LOGIN_ID__paper.pdf`, such as `achen__homework.pdf`.

**Checks**

- List shows **Alex Chen**, **Jordan Lee**, **Sam Patel** (roster names, not raw filenames).
- Status is **Uploaded** and score is `—`.
- Uploading a single file with the roster dropdown set attaches that student even if the filename is different.
- Optional **Student name** field overrides the label when the file does not match.
- A second submission for the same student is reported as a duplicate instead of being added.
- A name prefix is only accepted when it uniquely identifies the longest matching roster name; duplicate names remain unresolved.

### Manifest and unresolved review

1. Upload files with non-identifying names and a CSV containing `filename,sis_login_id`.
2. Confirm the result reports matched, ambiguous, unmatched, duplicate, and rejected counts.
3. Upload a filename that matches two students with the same full name. Confirm it says **Needs match** rather than choosing one.
4. Select the correct student from the row and choose **Match**.

**Checks**

- Manifest mapping takes priority over filename matching.
- SIS Login ID is checked first. Canvas ID, student ID, and email remain exact-match fallbacks; arbitrary filename fragments are not used.
- **Grade ungraded** excludes unresolved submissions and reports how many still need review.

### Import from Canvas

This requires a connected Canvas account and a synced Canvas course roster.

1. Open the assignment in Canvas and copy the number after `/assignments/` in its URL.
2. Enter it under **Import from Canvas** and start the import.
3. Confirm supported PDF/TXT/Markdown attachments map to students by Canvas user ID.
4. Import again. Unchanged submissions should be counted without creating duplicates.
5. Submit a newer attempt in Canvas and import again. The stored work updates and any old grade is cleared for explicit regrading.

**Checks**

- Unsupported or oversized attachments are skipped with warnings.
- Canvas users absent from the active roster enter **Needs match**.
- Existing local submissions for the same student are not overwritten.

### Handwritten or scanned PDF

Upload `tests/seed/assignment1/Solutions/png2pdf__3__score0.pdf` (photographed pages) and `Homework1_CSE_230_score0_1.pdf` (stylus handwriting).

**Checks**

- Banner: each file looks handwritten or scanned and will be scored 0.
- Row status **Handwritten**, counted under **Needs attention**.
- **Grade ungraded** includes them. Afterward, the row shows **Handwritten — scored 0** with a `0 / total` score, and no model call is made (this works without an API key).
- The paper explains why it was flagged. Each criterion shows 0 with a handwriting note.
- On `Homework1`, select **Not handwritten — grade normally**. The 0 disappears, the paper returns to **Ready to grade**, and the page shows who cleared the flag.
- `png2pdf` has no selectable text, so the clear button is not shown. Use a score override for manual grading.

Short typed answers (for example `Assignment_1_score0_1.pdf`) must not be flagged.

---

## 6. Grading

You need a saved rubric and extractable text.

### One paper

1. Open **Alex Chen**.
2. Confirm extracted student work is visible.
3. **Grade this submission**. Wait for the model.
4. Expect a total (for example `3 / 3`), a short summary, and a card per criterion:

   - Points awarded vs max
   - **Full credit** or a deduction like `−0.5`
   - An explanation for the deduction
   - A quoted snippet from the student work when the model found evidence

Alex’s sample is a complete correct write-up, so most criteria should be full credit. Jordan misses the CPI change on Q1(b) and the frequency on Q2(b). Sam is mostly wrong on Q1.

### Whole stack

On **Submissions**, click **Grade ungraded**. It scores every remaining paper that has text and scores flagged handwritten papers 0. Papers that are already graded are skipped.

**Checks**

- Home page progress: `3 of 3 graded` (if you uploaded three text files).
- Failed grading (bad or missing API key) shows **Failed** and a link to check the key in Account settings.
- Rate-limit errors ask you to wait and try again.

### Grade again after rubric edits

1. On overview, change a criterion (points or full-credit text) and **Save rubric**.
2. Grades are cleared. Submissions page may note that ungraded papers are ready.
3. Open one paper → **Grade again**, or **Grade ungraded** for the stack.

---

## 7. Instructor override

On a graded paper, each criterion has **Override points** and **Override note**.

1. Change Jordan’s Q1(b) score (for example from a model deduction to `1.0`).
2. Enter a note of at least 3 characters, e.g. `Partial credit for the 12% time target.`
3. **Save override**.

**Checks**

- Total score updates.
- Header can show **Override**.
- “Model had X. Instructor override is in effect.”
- Changing the score with no note (or a 1–2 character note) is rejected.
- Points outside `0` … max for that criterion are rejected.
- Setting the score back to the model value clears the override note.

---

## 8. Class-wide review

Open **Review** after at least two papers are graded.

**Checks**

- With fewer than two graded papers: “Need more graded papers.”
- **Score distribution** buckets: Under 50%, 50–70%, 70–90%, 90–100%. Counts should add up to the number of graded submissions.
- Deduction clusters group similar reasons. **Same mark** means those students received the same points for that mistake. A range like `0–0.5 pts` with a warning means similar reasons got different scores — open those papers and override if needed.
- Full-credit papers do not appear in deduction clusters.
- Student names in a cluster link to that submission.

The sample set is small; you may see one cluster around Q1(b) (Jordan and Sam) and another around Q2.

---

## 9. Export

Open **Export** from Assignment, Submissions or Review. Check keyboard navigation and Escape, then download each format.

| Button           | File name pattern              | Contents |
|------------------|--------------------------------|----------|
| **GradeLens CSV**    | `{title}.csv`                  | Student, file, status, awarded, possible, one column per criterion |
| **Canvas CSV**       | `{title}-canvas.csv`           | Canvas-style header + Points Possible row; score in a column named `{Assignment} ({possible})`; email in SIS Login ID when the roster has email |
| **Gradescope CSV**   | `{title}-gradescope.csv`       | First / last name split, email, total score, status |

Open each file in a spreadsheet.

**Checks**

- Roster names, not filenames, in the Student column when matching worked.
- Per-criterion columns exist only on the GradeLens CSV.
- Ungraded rows have empty scores.
- Overrides are reflected in the exported totals (and GradeLens per-criterion cells).

---

## 10. Navigation and cleanup

**Checks**

- The course sidebar contains Overview, Assignments, Roster, Grades, Teaching staff, Course settings and Help. Open Analytics under Archived views. Old calendar links should open Assignments sorted by due date, with undated work last.
- While signed in, **Help / Documentation** opens `/help` instead of redirecting to Courses. The field guide covers accounts, courses, roster, assignments, rubric, grading, feedback, and exports.
- Courses home: search, role summary, one Add course action, and distinctive course cards.
- **Delete assignment** asks for confirmation, then returns home. Confirm the assignment disappears from the course.

TAs see the same grading UI. Only the course instructor manages TA invites.

---

## Suggested happy-path script (about 15 minutes)

Use this if you want one pass that hits almost every feature:

1. Sign up → new course `CSE230` → add Alex, Jordan, Sam (with emails).
2. New assignment with the sample questions and solutions.
3. Generate rubric → confirm 3-point split → save.
4. Upload the three sample `.txt` files together → names match the roster.
5. Grade ungraded → open each paper and read one deduction + quote.
6. Override one score with a note → total updates.
7. Review: distribution counts and at least one deduction cluster.
8. Download all three CSVs.
9. (Optional second browser) Invite a TA and confirm they can open the assignment.
10. Log out and log back in.

---

## Automated tests

From the repo root:

```bash
npm test
```

These cover parsing, CSV shapes, roster filename matching, override rules, course options, API validation, and Help field coverage. They do not call the LLM or the browser.

---

## Known gaps (do not treat as bugs)

See [FEATURES.md](../FEATURES.md) **Later** and **Ideas**. In particular:

- Photo / scan / handwriting OCR is not implemented. Handwritten and scanned PDFs score 0 by design.
- There is no student-facing release or regrade-request UI.
- Production hosting and cloud file storage are not set up; this is a local app.
