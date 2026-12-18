import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { extractDocument } from "@/lib/extract";
import {
  NO_TEXT_REASON,
  detectHandwriting,
  isHandwritingFlagged,
  looksGarbled,
  type PageSignals,
} from "@/lib/handwriting";

const page = (text: string, signals: Partial<PageSignals> = {}): PageSignals => ({
  text,
  imageCoverage: 0,
  pathCount: 0,
  invisibleTextShare: 0,
  ...signals,
});
const typed = (text: string) => page(text);

describe("detectHandwriting", () => {
  it("flags a PDF with no selectable text", () => {
    expect(detectHandwriting([typed(""), typed("  \n")])).toEqual({
      flagged: true,
      reason: NO_TEXT_REASON,
    });
  });

  it("flags full-page scans with little text", () => {
    const verdict = detectHandwriting([
      page("Q1", { imageCoverage: 1 }),
      page("", { imageCoverage: 0.95 }),
    ]);
    expect(verdict.flagged).toBe(true);
    expect(verdict.reason).toMatch(/2 of 2 pages look like scanned/);
  });

  it("flags scans whose automatic text layer is garbled", () => {
    const verdict = detectHandwriting([
      page("CPU: 5* 64DM |.2 * 64oM PerlsmaNee Pepun o.1329 CPU2 3 56o133 CPUI 0.93SIS tim 640Mntnetio", {
        imageCoverage: 1,
      }),
    ]);
    expect(verdict.flagged).toBe(true);
  });

  it("flags stylus handwriting drawn as vector strokes", () => {
    const verdict = detectHandwriting([
      page("Homework 1 CSE230 Question 1", { pathCount: 320 }),
      page("Part B", { pathCount: 380 }),
    ]);
    expect(verdict.flagged).toBe(true);
    expect(verdict.reason).toMatch(/stylus/);
  });

  it("flags stylus handwriting under a note app's recognized-text layer", () => {
    const recognized = "Question 1: T = Instruction Count x CPI / Clock Rate = 0.2sec ".repeat(12);
    const verdict = detectHandwriting([page(recognized, { pathCount: 1365, invisibleTextShare: 1 })]);
    expect(verdict.flagged).toBe(true);
  });

  it("does not flag short typed answers", () => {
    expect(detectHandwriting([typed("a) 6.4 GHz"), typed("b) 2.36")]).flagged).toBe(false);
  });

  it("does not flag math-heavy typed work with diagrams", () => {
    const work = "CPI = (1 x 10) + (2 x 4) + (3 x 8) + (4 x 6) / 28 = 2.36\n𝐶𝑃𝐼 × 𝐼𝐶 / 𝑓 = 1.95 billion instructions per second";
    const verdict = detectHandwriting([page(work, { imageCoverage: 0.07, pathCount: 1365 })]);
    expect(verdict.flagged).toBe(false);
  });

  it("does not flag OCR'd typed scans with clean text", () => {
    const verdict = detectHandwriting([
      page("Question 1. The execution time of CPU1 is 0.2 seconds and CPU2 is faster by a factor of 1.35.", {
        imageCoverage: 1,
      }),
    ]);
    expect(verdict.flagged).toBe(false);
  });

  it("needs most non-blank pages to look handwritten", () => {
    const mixed = [
      typed("Question 1: the speedup is 1.35 because CPU2 has a lower CPI."),
      typed("Question 2: the weighted CPI is 2.36."),
      page("", { imageCoverage: 1 }),
      typed(""),
    ];
    expect(detectHandwriting(mixed).flagged).toBe(false);
  });
});

describe("looksGarbled", () => {
  it("accepts ordinary answers with units and labels", () => {
    expect(looksGarbled("a) CPU1 is 1.35 times slower than CPU2 at 4.8GHz and 5.2GHz")).toBe(false);
  });

  it("rejects scanner fragments", () => {
    expect(looksGarbled("5* 64DM |.2 * 64oM PerlsmaNee o.1329 56o133 0.93SIS 640Mntnetio o.006 4.8GH 5.S44 S.4s2")).toBe(true);
  });
});

describe("isHandwritingFlagged", () => {
  it("respects a grader clearing the flag", () => {
    expect(isHandwritingFlagged({ handwrittenReason: "scan", handwrittenClearedAt: null })).toBe(true);
    expect(isHandwritingFlagged({ handwrittenReason: "scan", handwrittenClearedAt: new Date() })).toBe(false);
    expect(isHandwritingFlagged({ handwrittenReason: null, handwrittenClearedAt: null })).toBe(false);
  });
});

describe("handwriting detection on sample PDFs", () => {
  const seed = join(process.cwd(), "tests/seed/assignment1/Solutions");
  // Image scans, a scan with a garbled text layer, phone photos after typed question
  // pages, stylus handwriting, and stylus handwriting with a recognized-text layer.
  const handwritten = new Set([
    "Assignment_1_submission_score0.pdf",
    "png2pdf__3__score0.pdf",
    "combinepdf__3__score0.pdf",
    "CA1_score0.pdf",
    "Homework1_CSE_230_score0_1.pdf",
    "CSE230_assignment_1_score0.pdf",
  ]);

  it("flags only the handwritten seed submissions", async () => {
    const files = (await readdir(seed)).filter((file) => file.endsWith(".pdf"));
    const flagged = [];
    for (const file of files) {
      const result = await extractDocument(file, await readFile(join(seed, file)));
      if (result.handwriting.flagged) flagged.push(file);
    }
    expect(new Set(flagged)).toEqual(handwritten);
  }, 60_000);

  it("never flags the typed grading-evaluation submissions", async () => {
    const root = join(process.cwd(), "tests/fixtures/grading-evaluation");
    const sets = (await readdir(root, { withFileTypes: true })).filter((entry) => entry.isDirectory());
    for (const set of sets) {
      const folder = join(root, set.name, "submissions");
      for (const file of await readdir(folder)) {
        const result = await extractDocument(file, await readFile(join(folder, file)));
        expect(result.handwriting, `${set.name}/${file}`).toEqual({ flagged: false, reason: null });
      }
    }
  }, 60_000);
});
