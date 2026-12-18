import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  guardAssignment: vi.fn(),
  submissionFindFirst: vi.fn(),
  submissionUpdate: vi.fn(),
  gradeResultDeleteMany: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock("@/lib/access", () => ({ guardAssignment: mocks.guardAssignment }));
vi.mock("@/lib/db", () => ({
  prisma: {
    submission: { findFirst: mocks.submissionFindFirst, update: mocks.submissionUpdate },
    gradeResult: { deleteMany: mocks.gradeResultDeleteMany },
    $transaction: mocks.transaction,
  },
}));

import { DELETE } from "@/app/api/assignments/[id]/submissions/[sid]/handwriting/route";

const context = { params: Promise.resolve({ id: "assignment-1", sid: "sub-1" }) };
const request = () => new Request("http://localhost", { method: "DELETE" });
const flagged = {
  id: "sub-1",
  assignmentId: "assignment-1",
  extractedText: "a) 6.4 GHz",
  handwrittenReason: "1 of 1 page look like scanned or photographed pages with little readable text.",
  handwrittenClearedAt: null,
  status: "handwritten",
};

describe("clearing a handwriting flag", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.guardAssignment.mockResolvedValue({
      ok: true,
      user: { id: "grader-1" },
      assignment: { id: "assignment-1", courseId: "course-1" },
    });
    mocks.submissionUpdate.mockImplementation((args) => ({ op: "update", args }));
    mocks.gradeResultDeleteMany.mockImplementation((args) => ({ op: "deleteMany", args }));
  });

  it("removes the automatic 0 and returns the paper to the grading queue", async () => {
    mocks.submissionFindFirst.mockResolvedValue(flagged);

    const response = await DELETE(request(), context);

    expect(response.status).toBe(200);
    const [deleteGrade, update] = mocks.transaction.mock.calls[0][0];
    expect(deleteGrade).toEqual({ op: "deleteMany", args: { where: { submissionId: "sub-1" } } });
    expect(update.args.data).toMatchObject({
      handwrittenClearedById: "grader-1",
      status: "uploaded",
    });
    expect(update.args.data.handwrittenClearedAt).toBeInstanceOf(Date);
  });

  it("keeps other grades when the paper was not scored yet", async () => {
    mocks.submissionFindFirst.mockResolvedValue({ ...flagged, status: "uploaded" });

    await DELETE(request(), context);

    const operations = mocks.transaction.mock.calls[0][0];
    expect(operations).toHaveLength(1);
    expect(operations[0].args.data).not.toHaveProperty("status");
  });

  it("refuses PDFs with no selectable text", async () => {
    mocks.submissionFindFirst.mockResolvedValue({ ...flagged, extractedText: "" });

    const response = await DELETE(request(), context);

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({ error: expect.stringMatching(/score override/) });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("refuses submissions that are not flagged", async () => {
    mocks.submissionFindFirst.mockResolvedValue({ ...flagged, handwrittenClearedAt: new Date() });

    const response = await DELETE(request(), context);

    expect(response.status).toBe(400);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("returns 404 for a submission outside the assignment", async () => {
    mocks.submissionFindFirst.mockResolvedValue(null);
    expect((await DELETE(request(), context)).status).toBe(404);
  });
});
