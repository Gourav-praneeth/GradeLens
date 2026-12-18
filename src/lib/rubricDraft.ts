import type { GradeDraftScore, RubricDraftCriterion } from "./types";

type JsonObject = Record<string, unknown>;

export function cleanRubricCriteria(raw: unknown): RubricDraftCriterion[] {
  const criteria = Array.isArray(raw) ? raw : [];
  return criteria.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as JsonObject;
    const label = String(row.label ?? "").trim();
    const maxPoints = Number(row.maxPoints);
    const fullCreditDescription = String(row.fullCreditDescription ?? "").trim();
    if (!label || !Number.isFinite(maxPoints) || maxPoints <= 0 || !fullCreditDescription) {
      return [];
    }
    return [{ label, maxPoints, fullCreditDescription }];
  });
}

export function assembleGradeScores(
  criteria: Array<{ id: string; maxPoints: number }>,
  scoresRaw: unknown,
): GradeDraftScore[] {
  const invalid = () => new Error("The model returned an invalid grading draft. No grades were changed. Try grading again.");
  if (!Array.isArray(scoresRaw) || scoresRaw.length !== criteria.length) throw invalid();

  const rows = new Map<string, JsonObject>();
  for (const item of scoresRaw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) throw invalid();
    const row = item as JsonObject;
    if (typeof row.criterionId !== "string" || rows.has(row.criterionId)) throw invalid();
    rows.set(row.criterionId, row);
  }

  return criteria.map((criterion) => {
    const match = rows.get(criterion.id);
    const awarded = match?.pointsAwarded;
    const reason = match?.deductionReason;
    if (!match || typeof awarded !== "number" || !Number.isFinite(awarded)
      || awarded < 0 || awarded > criterion.maxPoints || typeof reason !== "string" || !reason.trim()) {
      throw invalid();
    }

    return {
      criterionId: criterion.id,
      pointsAwarded: awarded,
      deductionReason: reason.trim(),
      evidenceQuote: typeof match.evidenceQuote === "string" ? match.evidenceQuote.trim() : "",
    };
  });
}

export function verifyEvidenceQuote(studentText: string, quote: string): boolean {
  const normalize = (value: string) => value.normalize("NFKC").replace(/\s+/g, " ").trim();
  const normalized = normalize(quote);
  return normalized.length > 0 && normalize(studentText).includes(normalized);
}
