import { extensionOf } from "./files";
import { detectHandwriting, type HandwritingVerdict, type PageSignals } from "./handwriting";

export type ExtractedDocument = {
  text: string;
  warning: string | null;
  handwriting: HandwritingVerdict;
};

const NOT_FLAGGED: HandwritingVerdict = { flagged: false, reason: null };

export async function extractDocument(
  filename: string,
  bytes: Uint8Array,
): Promise<ExtractedDocument> {
  const ext = extensionOf(filename);

  if (ext === ".txt" || ext === ".md") {
    const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes).trim();
    if (!text) {
      return { text: "", warning: "That text file is empty.", handwriting: NOT_FLAGGED };
    }
    return { text, warning: null, handwriting: NOT_FLAGGED };
  }

  if (ext === ".pdf") {
    return extractPdf(copyBytes(bytes));
  }

  throw new Error("Use a PDF or a .txt file.");
}

function copyBytes(bytes: Uint8Array): Uint8Array {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy;
}

async function extractPdf(bytes: Uint8Array): Promise<ExtractedDocument> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(bytes);
  const result = await extractText(pdf, { mergePages: false });
  const pages = result.text.map((page) => normalizeExtractedText(page));
  const text = normalizeExtractedText(pages.join("\n"));
  const handwriting = detectHandwriting(await pageSignals(pdf, pages));

  if (!text) {
    return {
      text: "",
      warning:
        "No selectable text in this PDF. It may be a scan. Paste the text or use a text-based PDF.",
      handwriting,
    };
  }

  return { text, warning: null, handwriting };
}

type PdfDocument = Awaited<ReturnType<typeof import("unpdf").getDocumentProxy>>;
type Matrix = [number, number, number, number, number, number];

function multiply(m: Matrix, n: Matrix): Matrix {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

// Measures image coverage and vector strokes per page. If the drawing operators cannot be
// read, the page is treated as plain text so detection falls back to the text alone.
async function pageSignals(pdf: PdfDocument, pages: string[]): Promise<PageSignals[]> {
  const { getResolvedPDFJS } = await import("unpdf");
  const { OPS } = await getResolvedPDFJS();
  const imageOps = new Set<number>(
    [
      OPS.paintImageXObject,
      OPS.paintInlineImageXObject,
      OPS.paintImageXObjectRepeat,
      OPS.paintImageMaskXObject,
    ].filter((op): op is number => typeof op === "number"),
  );
  const textOps = new Set<number>([
    OPS.showText,
    OPS.showSpacedText,
    OPS.nextLineShowText,
    OPS.nextLineSetSpacingShowText,
  ]);
  const identity: Matrix = [1, 0, 0, 1, 0, 0];
  const signals: PageSignals[] = [];

  for (let index = 0; index < pages.length; index += 1) {
    const signal: PageSignals = {
      text: pages[index],
      imageCoverage: 0,
      pathCount: 0,
      invisibleTextShare: 0,
    };
    signals.push(signal);
    try {
      const page = await pdf.getPage(index + 1);
      const [x0, y0, x1, y1] = page.view;
      const pageArea = Math.abs((x1 - x0) * (y1 - y0)) || 1;
      const { fnArray, argsArray } = await page.getOperatorList();
      let ctm = identity;
      let renderMode = 0;
      let visibleText = 0;
      let invisibleText = 0;
      const stack: Array<{ ctm: Matrix; renderMode: number }> = [];
      for (let op = 0; op < fnArray.length; op += 1) {
        const fn = fnArray[op];
        const args = argsArray[op] as unknown[] | null;
        if (fn === OPS.save) {
          stack.push({ ctm, renderMode });
        } else if (fn === OPS.restore) {
          ({ ctm, renderMode } = stack.pop() ?? { ctm: identity, renderMode: 0 });
        } else if (fn === OPS.setTextRenderingMode) {
          renderMode = Number(args?.[0] ?? 0);
        } else if (textOps.has(fn)) {
          // Modes 3 and 7 draw glyphs without painting them.
          if (renderMode === 3 || renderMode === 7) invisibleText += 1;
          else visibleText += 1;
        } else if (fn === OPS.transform && args) {
          ctm = multiply(ctm, args as Matrix);
        } else if (fn === OPS.paintFormXObjectBegin) {
          stack.push({ ctm, renderMode });
          if (Array.isArray(args?.[0])) ctm = multiply(ctm, args[0] as Matrix);
        } else if (fn === OPS.paintFormXObjectEnd) {
          ({ ctm, renderMode } = stack.pop() ?? { ctm: identity, renderMode: 0 });
        } else if (fn === OPS.constructPath) {
          signal.pathCount += 1;
        } else if (imageOps.has(fn)) {
          const area = Math.abs(ctm[0] * ctm[3] - ctm[1] * ctm[2]);
          signal.imageCoverage = Math.max(signal.imageCoverage, Math.min(area / pageArea, 1));
        }
      }
      const textRuns = visibleText + invisibleText;
      signal.invisibleTextShare = textRuns ? invisibleText / textRuns : 0;
    } catch {
      signal.imageCoverage = 0;
      signal.pathCount = 0;
      signal.invisibleTextShare = 0;
    }
  }
  return signals;
}

const SUPERSCRIPT: Record<string, string> = {
  "⁰": "0",
  "¹": "1",
  "²": "2",
  "³": "3",
  "⁴": "4",
  "⁵": "5",
  "⁶": "6",
  "⁷": "7",
  "⁸": "8",
  "⁹": "9",
  "⁺": "+",
  "⁻": "-",
};

export function normalizeExtractedText(value: string): string {
  return value
    .replace(/\u0000/g, "")
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+/g, (run) =>
      `^${[...run].map((character) => SUPERSCRIPT[character] ?? character).join("")}`,
    )
    .replace(/[−–—]/g, "-")
    .trim();
}
