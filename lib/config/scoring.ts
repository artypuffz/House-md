// Importance-scoring weights.
//
// This is a heuristic used to sort/prioritize the personal reading feed —
// NOT a validated bibliometric score. Keep all magic numbers here so the
// scoring logic in lib/scoring.ts stays readable and this file stays the
// single place to tune behavior.

export const SCORING_WEIGHTS = {
  // --- Evidence maturity / article type (base points by classified type) ---
  articleTypeBase: {
    GUIDELINE: 45,
    META_ANALYSIS: 34,
    SYSTEMATIC_REVIEW: 30,
    RCT_PHASE_3: 30,
    RCT: 26,
    RCT_PHASE_2: 18,
    CONSENSUS_STATEMENT: 38,
    PROSPECTIVE_COHORT: 16,
    COMPARATIVE_EFFECTIVENESS: 16,
    DIAGNOSTIC_STUDY: 14,
    PROGNOSTIC_STUDY: 13,
    PUBLIC_HEALTH: 13,
    TRANSLATIONAL: 10,
    RETROSPECTIVE_COHORT: 9,
    CASE_CONTROL: 8,
    CROSS_SECTIONAL: 7,
    RCT_PHASE_1: 6,
    REVIEW: 5,
    BASIC_SCIENCE: 5,
    CASE_REPORT: 1,
    EDITORIAL: 0,
    COMMENT: 0,
    CORRECTION: 0,
    OTHER: 4,
  } as Record<string, number>,

  // --- Evidence quality modifiers (design attributes) ---
  randomizedBonus: 8,
  controlledBonus: 4,
  multicenterBonus: 5,
  multinationalBonus: 4,
  blindedBonus: 3,

  // --- Scale (sample size) ---
  sampleSizeThresholds: [
    { min: 10000, points: 10 },
    { min: 1000, points: 7 },
    { min: 300, points: 4 },
    { min: 100, points: 2 },
  ],

  // --- Clinical relevance keywords found in outcome/title/abstract text ---
  clinicalRelevanceKeywordPoints: 4, // per matched high-relevance keyword, capped
  clinicalRelevanceKeywordCap: 12,
  clinicalRelevanceKeywords: [
    "mortality", "death", "survival", "hospitalization", "stroke",
    "myocardial infarction", "cardiovascular event", "progression-free survival",
    "overall survival", "quality of life", "major bleeding", "recurrence",
    "relapse", "disability", "remission",
  ],

  // --- Journal signal (modest weight, per requirement #10/#11) ---
  journalTierBonus: {
    A: 8,
    B: 5,
    UNRANKED: 0,
  } as Record<string, number>,

  // --- EBM appraisal penalties (see lib/outcomeClassification.ts, ---
  // --- detectEarlyStopping() in lib/classification.ts) ---
  // A surrogate/biomarker primary outcome is weaker evidence of
  // patient-important benefit than a hard clinical endpoint — penalized,
  // not just "not bonused", to keep it from outranking hard-endpoint
  // studies with a similar base score.
  surrogateOutcomePenalty: -6,
  // Trials stopped early for efficacy are a well-documented source of
  // inflated effect sizes. Futility/safety stops aren't penalized here —
  // they're a different (non-inflationary) situation, just flagged in UI.
  stoppedEarlyForEfficacyPenalty: -5,

  // --- Caps ---
  maxScore: 100,

  // --- Label thresholds (derived from final 0-100 score) ---
  labelThresholds: {
    MUST_READ: 70,
    IMPORTANT: 50,
    WORTH_KNOWING: 32,
    // below WORTH_KNOWING => LOW_PRIORITY (kept in DB, hidden from default feed)
  },
};
