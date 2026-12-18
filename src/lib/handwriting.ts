// Heuristics that flag PDFs whose answers are handwritten or scanned rather than typed.
// GradeLens grades extracted text only, so flagged submissions are scored 0 unless a
// grader clears the flag. Thresholds were tuned against the PDFs in tests/seed.

export type PageSignals = {
  // Selectable text on the page, as extracted.
  text: string;
  // Largest share of the page covered by a single image, from 0 to 1.
  imageCoverage: number;
  // Number of vector paths drawn on the page (pen strokes in stylus exports).
  pathCount: number;
  // Share of text drawn invisibly, from 0 to 1. Scanners and note apps lay an invisible
  // recognized-text layer over the ink; typed documents draw their text visibly.
  invisibleTextShare: number;
};

export type HandwritingVerdict = {
  flagged: boolean;
  reason: string | null;
};

// A page this covered by one image is a photo or a scan.
export const SCAN_IMAGE_COVERAGE = 0.6;
// A scanned page with at least this much clean text is typed work run through OCR.
export const SCAN_TEXT_CHARS = 40;
// Stylus handwriting shows up as many vector strokes with almost no text.
export const INK_PATH_COUNT = 150;
export const INK_TEXT_CHARS = 60;
// A page whose text is almost all invisible carries a recognition layer, not typed text.
export const INVISIBLE_TEXT_SHARE = 0.8;
// A full-page scan with a recognition layer shorter than this is not a typed page.
export const OCR_PAGE_CHARS = 400;

export const NO_TEXT_REASON = "The PDF has no selectable text.";

function visibleChars(text: string): number {
  return text.replace(/\s+/g, "").length;
}

/**
 * True when text looks like a scanner's automatic text layer run over handwriting:
 * mostly fragments such as "64oM", "|.2" or "PerlsmaNee" instead of words and numbers.
 */
export function looksGarbled(text: string): boolean {
  const tokens = text.split(/\s+/).filter((token) => /[A-Za-z]/.test(token));
  if (tokens.length < 5) return false;
  const clean = tokens.filter((token) => {
    const core = token.replace(/^[("'[]+|[)"'\],.;:!?]+$/g, "");
    if (/^[A-Za-z]{2,}$/.test(core)) {
      return (
        /[aeiouyAEIOUY]/.test(core) &&
        (core === core.toLowerCase() ||
          core === core.toUpperCase() ||
          /^[A-Z][a-z]+$/.test(core))
      );
    }
    // Variables, units and labels such as "x", "a)", "CPU1", "Q2" or "4.8GHz".
    return /^([A-Za-z]|[A-Z]+\d+[a-z]?|[A-Za-z]\)|\d+(\.\d+)?([GMKk]?Hz|[mnµu]?s|[KMGT]?B|[KMG]|x))$/.test(core);
  });
  return clean.length / tokens.length < 0.5;
}

type PageKind = "blank" | "scan" | "ink" | "typed";

function classifyPage(page: PageSignals): PageKind {
  const chars = visibleChars(page.text);
  const recognized = page.invisibleTextShare >= INVISIBLE_TEXT_SHARE;
  if (page.imageCoverage >= SCAN_IMAGE_COVERAGE) {
    if (chars < SCAN_TEXT_CHARS || looksGarbled(page.text)) return "scan";
    if (recognized && chars < OCR_PAGE_CHARS) return "scan";
    return "typed";
  }
  if (page.pathCount >= INK_PATH_COUNT && (chars < INK_TEXT_CHARS || recognized)) return "ink";
  if (chars === 0) return "blank";
  return "typed";
}

/**
 * Flags a PDF when it has no selectable text, or when most of its non-blank pages are
 * full-page scans or photos (with little, garbled or machine-recognized text) or stylus
 * drawings (with little text, or only a recognized-text layer). Short typed
 * answers alone are never enough to flag a page, so brief or math-heavy typed work passes.
 */
export function detectHandwriting(pages: PageSignals[]): HandwritingVerdict {
  if (pages.every((page) => visibleChars(page.text) === 0)) {
    return { flagged: true, reason: NO_TEXT_REASON };
  }

  const kinds = pages.map(classifyPage).filter((kind) => kind !== "blank");
  const scans = kinds.filter((kind) => kind === "scan").length;
  const ink = kinds.filter((kind) => kind === "ink").length;
  if (kinds.length === 0 || (scans + ink) * 2 < kinds.length) {
    return { flagged: false, reason: null };
  }

  const pageWord = (count: number) => `${count} of ${kinds.length} page${kinds.length === 1 ? "" : "s"}`;
  const reason =
    scans >= ink
      ? `${pageWord(scans)} look like scanned or photographed pages with little readable text.`
      : `${pageWord(ink)} look like handwriting drawn with a stylus.`;
  return { flagged: true, reason };
}

export function isHandwritingFlagged(submission: {
  handwrittenReason: string | null;
  handwrittenClearedAt: Date | null;
}): boolean {
  return Boolean(submission.handwrittenReason) && !submission.handwrittenClearedAt;
}

export const handwritingUploadWarning =
  "Looks handwritten or scanned, so it will be scored 0. Open it to clear the flag if it is typed work.";

export const HANDWRITTEN_SUMMARY_PREFIX = "Scored 0 because this submission appears to be handwritten or scanned.";

export function handwrittenSummary(reason: string): string {
  return `${HANDWRITTEN_SUMMARY_PREFIX} ${reason} GradeLens grades typed work only. If this is typed work, a grader can clear the handwriting flag and grade it normally.`;
}

export const HANDWRITTEN_DEDUCTION =
  "Not graded: the submission appears to be handwritten or scanned, so no points were awarded.";
