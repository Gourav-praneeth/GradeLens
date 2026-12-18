import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const tx = {
    gradeResult: { deleteMany: vi.fn(), create: vi.fn() },
    submission: { update: vi.fn() },
  };
  return {
    tx,
    submissionFindUnique: vi.fn(),
    submissionUpdate: vi.fn(),
    transaction: vi.fn(async (callback: (client: typeof tx) => Promise<void>) => callback(tx)),
    gradeSubmission: vi.fn(),
    resolveLlmCredentials: vi.fn(),
  };
});

vi.mock("@/lib/db", () => ({
  prisma: {
    submission: { findUnique: mocks.submissionFindUnique, update: mocks.submissionUpdate },
    $transaction: mocks.transaction,
  },
}));
vi.mock("@/lib/llm", () => ({ gradeSubmission: mocks.gradeSubmission }));
vi.mock("@/lib/llmKeys", () => ({ resolveLlmCredentials: mocks.resolveLlmCredentials }));

import { runGrading } from "@/lib/grading";

const criteria = [
  { id: "c1", label: "Part A", maxPoints: 2, fullCreditDescription: "Correct", sortOrder: 0 },
  { id: "c2", label: "Part B", maxPoints: 3, fullCreditDescription: "Correct", sortOrder: 1 },
];

function submission(overrides: Record<string, unknown> = {}) {
  return {
    id: "sub-1",
    extractedText: "",
    extractWarning: "No selectable text in this PDF.",
    handwrittenReason: "The PDF has no selectable text.",
    handwrittenClearedAt: null,
    gradeResult: null,
    assignment: {
      title: "Assignment 1",
      questionsText: "Q",
      solutionsText: "S",
      rubric: { criteria },
    },
    ...overrides,
  };
}

describe("grading handwritten submissions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("scores flagged work 0 on every criterion without calling the model", async () => {
    mocks.submissionFindUnique.mockResolvedValue(submission());

    await runGrading("sub-1", "user-1");

    expect(mocks.gradeSubmission).not.toHaveBeenCalled();
    expect(mocks.resolveLlmCredentials).not.toHaveBeenCalled();
    const created = mocks.tx.gradeResult.create.mock.calls[0][0].data;
    expect(created).toMatchObject({ submissionId: "sub-1", totalAwarded: 0, totalPossible: 5 });
    expect(created.summary).toMatch(/Scored 0 .*handwritten or scanned.*no selectable text/i);
    expect(created.scores.create).toHaveLength(2);
    expect(created.scores.create.every((score: { pointsAwarded: number }) => score.pointsAwarded === 0)).toBe(true);
    expect(mocks.tx.submission.update).toHaveBeenCalledWith({
      where: { id: "sub-1" },
      data: { status: "handwritten" },
    });
  });

  it("grades normally once a grader clears the flag", async () => {
    mocks.submissionFindUnique.mockResolvedValue(
      submission({ extractedText: "a) 6.4 GHz", handwrittenClearedAt: new Date() }),
    );
    mocks.resolveLlmCredentials.mockResolvedValue({ provider: "test" });
    mocks.gradeSubmission.mockResolvedValue({
      summary: "Good",
      scores: [
        { criterionId: "c1", pointsAwarded: 2, deductionReason: "", evidenceQuote: "" },
        { criterionId: "c2", pointsAwarded: 1, deductionReason: "Missing units", evidenceQuote: "" },
      ],
    });

    await runGrading("sub-1", "user-1");

    expect(mocks.gradeSubmission).toHaveBeenCalledTimes(1);
    expect(mocks.tx.gradeResult.create.mock.calls[0][0].data.totalAwarded).toBe(3);
    expect(mocks.tx.submission.update).toHaveBeenCalledWith({
      where: { id: "sub-1" },
      data: { status: "graded" },
    });
  });

  it("still refuses unflagged files with no text", async () => {
    mocks.submissionFindUnique.mockResolvedValue(
      submission({ handwrittenReason: null, extractWarning: "That text file is empty." }),
    );
    await expect(runGrading("sub-1", "user-1")).rejects.toThrow(/empty/);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});
