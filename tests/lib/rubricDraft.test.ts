import { describe, expect, it } from "vitest";
import { assembleGradeScores, cleanRubricCriteria, verifyEvidenceQuote } from "@/lib/rubricDraft";

describe("cleanRubricCriteria", () => {
  it("drops incomplete rows", () => {
    const cleaned = cleanRubricCriteria([
      { label: "Base case", maxPoints: 4, fullCreditDescription: "Handles n <= 1." },
      { label: "", maxPoints: 2, fullCreditDescription: "Missing label" },
      { label: "Bad", maxPoints: 0, fullCreditDescription: "Zero" },
    ]);
    expect(cleaned).toHaveLength(1);
    expect(cleaned[0]?.label).toBe("Base case");
  });
});

describe("assembleGradeScores", () => {
  const criteria = [
    { id: "c1", maxPoints: 0.5 },
    { id: "c2", maxPoints: 1.5 },
  ];

  const first = { criterionId: "c1", pointsAwarded: 0.25, deductionReason: "Correct method." };
  const second = { criterionId: "c2", pointsAwarded: 0, deductionReason: "Unanswered." };

  it("preserves valid fractional and explicit zero scores in rubric order", () => {
    expect(assembleGradeScores(criteria, [second, first]).map((row) => row.pointsAwarded)).toEqual([0.25, 0]);
  });

  it.each([
    [first],
    [first, first],
    [first, { ...second, criterionId: "other" }],
    [{ ...first, pointsAwarded: 9 }, second],
    [{ ...first, pointsAwarded: -1 }, second],
    [{ ...first, pointsAwarded: "0" }, second],
    [{ ...first, pointsAwarded: Infinity }, second],
    [{ ...first, deductionReason: " " }, second],
  ].map((rows) => ({ rows })))("rejects an invalid draft ($rows)", ({ rows }) => {
    expect(() => assembleGradeScores(criteria, rows)).toThrow(/invalid grading draft/);
  });
});

describe("verifyEvidenceQuote", () => {
  it("matches normalized whitespace and rejects missing or fabricated quotes", () => {
    const text = "Then the result is\n    42.";
    expect(verifyEvidenceQuote(text, "the result is 42.")).toBe(true);
    expect(verifyEvidenceQuote(text, "the result is 43.")).toBe(false);
    expect(verifyEvidenceQuote(text, "")).toBe(false);
  });
});
