// Hard clinical (patient-important) vs. surrogate outcome classification.
//
// EBM rationale: a trial's clinical importance depends heavily on WHAT it
// measured, not just how rigorously it measured it. A well-run RCT with a
// biomarker/surrogate primary outcome (LDL, HbA1c, tumor size, ejection
// fraction) is weaker evidence for patient-important benefit than one
// measuring death, stroke, hospitalization, or cancer recurrence directly
// — surrogate improvements don't always translate into outcomes patients
// actually care about.
//
// Conservative by design: only classifies when the PRIMARY outcome can be
// isolated (a labeled section, or an explicit "primary outcome/endpoint
// was ..." sentence) — never by keyword-scanning the whole abstract,
// which risks false positives from background/rationale text (e.g. "given
// the high mortality of X..." in the introduction of a trial whose actual
// primary outcome is a biomarker). When the primary outcome can't be
// isolated, or the isolated text matches both categories, the result is
// UNCLEAR — matching the "prefer UNCLEAR over speculation" principle.

export type OutcomeType = "HARD_CLINICAL" | "SURROGATE" | "UNCLEAR";

const OUTCOME_SECTION_LABEL_KEYWORDS = [
  "outcome",
  "outcomes",
  "main outcome measures",
  "primary outcome",
  "primary endpoint",
  "measurements",
];

const PRIMARY_OUTCOME_SENTENCE_PATTERN =
  /(?:primary (?:outcome|endpoint|end point)|main outcome measure)s?\s+(?:was|were|:)\s*([^.]+)\./i;

const HARD_CLINICAL_KEYWORDS = [
  "death", "all-cause mortality", "mortality", "survival", "stroke", "myocardial infarction",
  "heart attack", "hospitalization", "hospitalisation", "readmission", "cancer recurrence",
  "recurrence", "disability", "fracture", "amputation", "dialysis", "renal failure",
  "kidney failure", "transplant", "quality of life", "cardiovascular death",
  "cardiovascular event", "major adverse cardiovascular event", "progression-free survival",
  "overall survival", "disease-free survival", "relapse", "remission", "functional outcome",
];

const SURROGATE_KEYWORDS = [
  "ldl", "cholesterol", "hba1c", "hemoglobin a1c", "blood pressure", "biomarker",
  "tumor size", "tumour size", "viral load", "bone density", "ejection fraction",
  "change from baseline", "surrogate", "c-reactive protein", "crp level", "triglyceride",
  "glucose level", "antibody titer", "antibody titre", "pain score", "biochemical response",
  "radiographic response", "imaging response", "lab value",
];

function isolatePrimaryOutcomeText(params: {
  abstract?: string;
  abstractStructured?: { label: string; text: string }[];
}): string | undefined {
  const { abstract, abstractStructured } = params;

  const labeledSection = abstractStructured?.find((s) =>
    OUTCOME_SECTION_LABEL_KEYWORDS.some((k) => s.label.toLowerCase().includes(k))
  );
  if (labeledSection) return labeledSection.text;

  if (abstract) {
    const match = abstract.match(PRIMARY_OUTCOME_SENTENCE_PATTERN);
    if (match) return match[1];
  }

  return undefined;
}

export function classifyOutcomeType(params: {
  abstract?: string;
  abstractStructured?: { label: string; text: string }[];
}): OutcomeType {
  const isolated = isolatePrimaryOutcomeText(params);
  if (!isolated) return "UNCLEAR";

  const text = isolated.toLowerCase();
  const hardMatch = HARD_CLINICAL_KEYWORDS.some((k) => text.includes(k));
  const surrogateMatch = SURROGATE_KEYWORDS.some((k) => text.includes(k));

  if (hardMatch && !surrogateMatch) return "HARD_CLINICAL";
  if (surrogateMatch && !hardMatch) return "SURROGATE";
  return "UNCLEAR";
}
