# Grading evaluation fixtures

This synthetic set contains four assignments and 15 submissions per assignment. Each folder has 3 full-credit, 8 partial-credit, and 4 low- or zero-credit samples. Use a disposable GradeLens course.

1. Import the shared `roster.csv` from the course roster page.
2. For each assignment folder, create an assignment with `questions.pdf` and paste `answer-key.txt` into Official solutions. Enter the rubric from `expected-scores.json`, including its partial-credit levels, and save it. Keep the expected student scores out of the rubric and prompt.
3. Upload the 15 PDFs under `submissions/`. Their filename prefixes match the SIS logins. You can also attach `upload-manifest.csv` to exercise explicit matching. Confirm all 15 are matched.
4. Grade and review the submissions. Before overriding any scores, export CSV and compare the AI totals and criterion scores with the expected scores. After review, verify the export reflects any instructor overrides.

Run `npm test -- tests/lib/gradingEvaluation.test.ts` to verify the inventory, text extraction, roster matches, score bands, allowed criterion values, and totals without contacting a provider. Regenerate with `python3 tests/fixtures/grading-evaluation/generate.py` (requires ReportLab).

## Human review and manual measurement

Dyuti leads the walkthrough. Gourav independently scores `eval01`, `eval06`, and `eval13` in each folder before checking the manifest. Reconcile disagreements in the key and manifest before treating the scores as a reference baseline.

For a manual provider run, record the commit, provider, model, date, failed runs, and the number of successfully scored submissions. Compute **submission-total mean absolute error** by averaging the absolute differences between AI totals and expected totals. Compute **exact criterion-score agreement** by dividing exact matches by the number of compared criterion scores. Keep failures separate and log discrepancies by assignment, synthetic ID, and criterion. Use the original model scores for comparisons.
