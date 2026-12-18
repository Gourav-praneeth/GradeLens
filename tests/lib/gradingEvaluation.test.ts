import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { expect, it } from "vitest";
import { extractDocument } from "@/lib/extract";
import { matchSubmissionToRoster } from "@/lib/roster";
import { parseRosterCsv } from "@/lib/rosterCsv";
import { parseSubmissionManifest } from "@/lib/submissionManifest";

const root = join(process.cwd(), "tests/fixtures/grading-evaluation");
const topics = ["01-numerical-reasoning", "02-conceptual-answers", "03-multistep-problem-solving", "04-written-explanation"];

type ExpectedScores = {
  rubric: Array<{
    label: string;
    maxPoints: number;
    fullCreditDescription: string;
    partialCreditLevels: Array<{ points: number; description: string }>;
  }>;
  submissions: Array<{
    studentId: string;
    filename: string;
    scores: Array<{ criterion: string; points: number; rationale: string }>;
    total: number;
  }>;
};

it.each(topics)("validates the %s evaluation fixtures", async (topic) => {
  const folder = join(root, topic);
  const roster = parseRosterCsv(await readFile(join(root, "roster.csv"), "utf8")).map((student) => ({
    ...student, id: student.sisLoginId ?? "",
  }));
  expect(roster).toHaveLength(15);
  const expected = JSON.parse(await readFile(join(folder, "expected-scores.json"), "utf8")) as ExpectedScores;
  const manifest = parseSubmissionManifest(await readFile(join(folder, "upload-manifest.csv"), "utf8"));
  const questions = await extractDocument("questions.pdf", await readFile(join(folder, "questions.pdf")));
  expect(questions.warning).toBeNull();
  const files = (await readdir(join(folder, "submissions"))).sort();
  expect(files).toHaveLength(15);
  expect(files).toEqual(expected.submissions.map((row) => row.filename).sort());
  expect(new Set(expected.submissions.map((row) => row.studentId)).size).toBe(15);
  expect(manifest.size).toBe(15);
  const allowed = new Map(expected.rubric.map((criterion) => {
    expect(questions.text).toContain(criterion.label);
    expect(criterion.fullCreditDescription.trim()).not.toBe("");
    const points = criterion.partialCreditLevels.map((level) => {
      expect(level.points).toBeGreaterThan(0);
      expect(level.points).toBeLessThan(criterion.maxPoints);
      expect(level.description.trim()).not.toBe("");
      return level.points;
    });
    expect(new Set(points).size).toBe(points.length);
    return [criterion.label, [0, ...points, criterion.maxPoints]];
  }));
  const max = expected.rubric.reduce((sum, row) => sum + row.maxPoints, 0);
  expect(expected.submissions.filter(({ total }) => total === max)).toHaveLength(3);
  expect(expected.submissions.filter(({ total }) => total > 2 && total < max)).toHaveLength(8);
  expect(expected.submissions.filter(({ total }) => total <= 2)).toHaveLength(4);
  for (const submission of expected.submissions) {
    const { filename, studentId, scores, total } = submission;
    const document = await extractDocument(filename, await readFile(join(folder, "submissions", filename)));
    expect(document.warning).toBeNull();
    expect(document.text).toContain(studentId);
    expect(matchSubmissionToRoster({ filename }, roster)).toMatchObject({ status: "matched", student: { id: studentId } });
    expect(matchSubmissionToRoster({ filename, explicit: manifest.get(filename) }, roster))
      .toMatchObject({ status: "matched", method: "manifest_sis_login", student: { id: studentId } });
    expect(scores.map((score) => score.criterion)).toEqual([...allowed.keys()]);
    for (const score of scores) {
      expect(document.text).toContain(score.criterion);
      expect(allowed.get(score.criterion)).toContain(score.points);
      expect(score.rationale.trim()).not.toBe("");
    }
    expect(scores.reduce((sum, score) => sum + score.points, 0)).toBe(total);
  }
}, 15000);
