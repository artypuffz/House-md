// Study-type classification (build brief §13).
//
// Uses PubMed PublicationType values as the primary, high-confidence
// signal. Falls back to conservative title/abstract keyword heuristics
// only when PubMed metadata doesn't directly indicate a design — and
// marks those with lower classificationConfidence rather than guessing
// confidently.

export type ArticleType =
  | "RCT" | "RCT_PHASE_1" | "RCT_PHASE_2" | "RCT_PHASE_3"
  | "SYSTEMATIC_REVIEW" | "META_ANALYSIS" | "GUIDELINE" | "CONSENSUS_STATEMENT"
  | "PROSPECTIVE_COHORT" | "RETROSPECTIVE_COHORT" | "CASE_CONTROL" | "CROSS_SECTIONAL"
  | "DIAGNOSTIC_STUDY" | "PROGNOSTIC_STUDY" | "COMPARATIVE_EFFECTIVENESS"
  | "PUBLIC_HEALTH" | "TRANSLATIONAL" | "BASIC_SCIENCE"
  | "REVIEW" | "EDITORIAL" | "COMMENT" | "CASE_REPORT" | "CORRECTION" | "OTHER";

export interface ClassificationResult {
  articleType: ArticleType;
  confidence: number; // 0-1
}

function hasType(types: string[], needle: string): boolean {
  const n = needle.toLowerCase();
  return types.some((t) => t.toLowerCase() === n);
}

function textIncludesAny(text: string, needles: string[]): boolean {
  const lower = text.toLowerCase();
  return needles.some((n) => lower.includes(n));
}

export function classifyArticleType(
  publicationTypes: string[],
  title: string,
  abstract: string | undefined
): ClassificationResult {
  const combinedText = `${title} ${abstract ?? ""}`;

  if (hasType(publicationTypes, "Practice Guideline") || hasType(publicationTypes, "Guideline")) {
    return { articleType: "GUIDELINE", confidence: 0.95 };
  }
  if (hasType(publicationTypes, "Consensus Development Conference")) {
    return { articleType: "CONSENSUS_STATEMENT", confidence: 0.9 };
  }
  if (hasType(publicationTypes, "Meta-Analysis")) {
    return { articleType: "META_ANALYSIS", confidence: 0.95 };
  }
  if (hasType(publicationTypes, "Systematic Review")) {
    return { articleType: "SYSTEMATIC_REVIEW", confidence: 0.9 };
  }
  if (hasType(publicationTypes, "Randomized Controlled Trial")) {
    if (hasType(publicationTypes, "Clinical Trial, Phase III")) {
      return { articleType: "RCT_PHASE_3", confidence: 0.9 };
    }
    if (hasType(publicationTypes, "Clinical Trial, Phase II")) {
      return { articleType: "RCT_PHASE_2", confidence: 0.85 };
    }
    return { articleType: "RCT", confidence: 0.85 };
  }
  if (hasType(publicationTypes, "Clinical Trial, Phase I")) {
    return { articleType: "RCT_PHASE_1", confidence: 0.75 };
  }
  if (hasType(publicationTypes, "Case Reports")) {
    return { articleType: "CASE_REPORT", confidence: 0.9 };
  }
  if (hasType(publicationTypes, "Published Erratum") || hasType(publicationTypes, "Retraction of Publication")) {
    return { articleType: "CORRECTION", confidence: 0.95 };
  }
  if (hasType(publicationTypes, "Editorial")) {
    return { articleType: "EDITORIAL", confidence: 0.95 };
  }
  if (hasType(publicationTypes, "Comment") || hasType(publicationTypes, "Letter")) {
    return { articleType: "COMMENT", confidence: 0.9 };
  }
  if (hasType(publicationTypes, "Comparative Study")) {
    return { articleType: "COMPARATIVE_EFFECTIVENESS", confidence: 0.6 };
  }
  if (hasType(publicationTypes, "Observational Study") || hasType(publicationTypes, "Multicenter Study")) {
    if (textIncludesAny(combinedText, ["retrospective"])) {
      return { articleType: "RETROSPECTIVE_COHORT", confidence: 0.55 };
    }
    if (textIncludesAny(combinedText, ["prospective"])) {
      return { articleType: "PROSPECTIVE_COHORT", confidence: 0.55 };
    }
    return { articleType: "PROSPECTIVE_COHORT", confidence: 0.4 };
  }
  if (hasType(publicationTypes, "Systematic Review") || hasType(publicationTypes, "Review")) {
    return { articleType: "REVIEW", confidence: 0.7 };
  }

  // Keyword fallback — lower confidence, explicit uncertainty.
  if (textIncludesAny(combinedText, ["cross-sectional"])) {
    return { articleType: "CROSS_SECTIONAL", confidence: 0.45 };
  }
  if (textIncludesAny(combinedText, ["case-control"])) {
    return { articleType: "CASE_CONTROL", confidence: 0.45 };
  }
  if (textIncludesAny(combinedText, ["retrospective cohort"])) {
    return { articleType: "RETROSPECTIVE_COHORT", confidence: 0.4 };
  }
  if (textIncludesAny(combinedText, ["prospective cohort"])) {
    return { articleType: "PROSPECTIVE_COHORT", confidence: 0.4 };
  }
  if (textIncludesAny(combinedText, ["diagnostic accuracy", "sensitivity and specificity"])) {
    return { articleType: "DIAGNOSTIC_STUDY", confidence: 0.4 };
  }
  if (textIncludesAny(combinedText, ["prognostic", "prognosis"])) {
    return { articleType: "PROGNOSTIC_STUDY", confidence: 0.35 };
  }
  if (textIncludesAny(combinedText, ["population-based", "public health"])) {
    return { articleType: "PUBLIC_HEALTH", confidence: 0.35 };
  }
  if (textIncludesAny(combinedText, ["in vitro", "mouse model", "murine", "cell line", "knockout mice"])) {
    return { articleType: "BASIC_SCIENCE", confidence: 0.4 };
  }
  if (textIncludesAny(combinedText, ["translational"])) {
    return { articleType: "TRANSLATIONAL", confidence: 0.3 };
  }

  return { articleType: "OTHER", confidence: 0.2 };
}

/** Best-effort sample size extraction from abstract text. Heuristic — not exact. */
export function extractSampleSize(abstract: string | undefined): number | undefined {
  if (!abstract) return undefined;
  const patterns = [
    /\bn\s*=\s*([\d,]{2,9})\b/i,
    /\b(?:enrolled|randomized|randomised|recruited|included)\s+(?:a total of\s+)?([\d,]{2,9})\s+(?:patients|participants|subjects|individuals|adults|children)/i,
    /\b([\d,]{2,9})\s+(?:patients|participants|subjects)\s+were\s+(?:enrolled|randomized|randomised|included)/i,
  ];
  let best: number | undefined;
  for (const re of patterns) {
    const match = abstract.match(re);
    if (match) {
      const n = Number(match[1].replace(/,/g, ""));
      if (Number.isFinite(n) && n >= 2 && n <= 5_000_000) {
        best = best ? Math.max(best, n) : n;
      }
    }
  }
  return best;
}

export function detectMulticenter(publicationTypes: string[], text: string): boolean {
  if (hasType(publicationTypes, "Multicenter Study")) return true;
  return textIncludesAny(text, ["multicenter", "multicentre", "multi-center", "multi-centre"]);
}

export function detectMultinational(text: string): boolean {
  return textIncludesAny(text, ["multinational", "international trial", "across countries", "multi-country"]);
}

export function detectControlled(text: string): boolean {
  return textIncludesAny(text, ["placebo-controlled", "placebo controlled", "controlled trial", "vs placebo", "versus placebo", "active-controlled"]);
}

export function detectBlinded(text: string): boolean {
  return textIncludesAny(text, ["double-blind", "double blind", "single-blind", "single blind", "triple-blind"]);
}

// Trials stopped early (for efficacy, futility, or safety) are a
// well-documented source of overestimated effect sizes — the early data
// that triggers stopping is, almost by definition, more extreme than the
// trial's true underlying effect would show with full follow-up. This is
// exactly the kind of caution a careful reader wants surfaced, not buried.
export type EarlyStoppingReason = "EFFICACY" | "FUTILITY" | "SAFETY" | "UNSPECIFIED";

export interface EarlyStoppingResult {
  wasStoppedEarly: boolean;
  reason?: EarlyStoppingReason;
}

const EARLY_STOPPING_PHRASES = [
  "stopped early", "terminated early", "halted early", "trial was stopped",
  "study was terminated", "discontinued early", "early termination",
  "stopped after an interim analysis", "stopped following an interim analysis",
  "stopped after the interim analysis",
];

export function detectEarlyStopping(text: string): EarlyStoppingResult {
  const lower = text.toLowerCase();
  const wasStoppedEarly = EARLY_STOPPING_PHRASES.some((p) => lower.includes(p));
  if (!wasStoppedEarly) return { wasStoppedEarly: false };

  let reason: EarlyStoppingReason = "UNSPECIFIED";
  if (textIncludesAny(lower, ["for efficacy", "for benefit", "due to efficacy", "overwhelming efficacy", "for superior efficacy"])) {
    reason = "EFFICACY";
  } else if (textIncludesAny(lower, ["for futility", "due to futility"])) {
    reason = "FUTILITY";
  } else if (textIncludesAny(lower, ["for safety", "for harm", "safety concerns", "due to safety"])) {
    reason = "SAFETY";
  }
  return { wasStoppedEarly: true, reason };
}
