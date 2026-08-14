import { describe, it, expect } from "vitest";
import { computeImportance, derivePracticeImpact } from "@/lib/scoring";

describe("computeImportance", () => {
  it("scores a large multicenter blinded phase III RCT with clinically meaningful endpoints as MUST_READ", () => {
    const r = computeImportance({
      articleType: "RCT_PHASE_3",
      isControlled: true,
      isMulticenter: true,
      isMultinational: true,
      isBlinded: true,
      sampleSize: 5000,
      journalTier: "A",
      title: "A Phase III Trial",
      abstract: "cardiovascular death or hospitalization mortality",
    });
    expect(r.label).toBe("MUST_READ");
    expect(r.score).toBeGreaterThanOrEqual(70);
  });

  it("scores a small single-center case report as LOW_PRIORITY", () => {
    const r = computeImportance({
      articleType: "CASE_REPORT",
      isControlled: false,
      isMulticenter: false,
      isMultinational: false,
      isBlinded: false,
      journalTier: "UNRANKED",
      title: "A rare presentation",
      abstract: "case report",
    });
    expect(r.label).toBe("LOW_PRIORITY");
  });

  it("never exceeds the 0-100 range", () => {
    const r = computeImportance({
      articleType: "GUIDELINE",
      isControlled: true,
      isMulticenter: true,
      isMultinational: true,
      isBlinded: true,
      sampleSize: 1_000_000,
      journalTier: "A",
      title: "mortality death hospitalization overall survival",
      abstract: "mortality death hospitalization overall survival major bleeding recurrence",
    });
    expect(r.score).toBeLessThanOrEqual(100);
    expect(r.score).toBeGreaterThanOrEqual(0);
  });

  it("always includes an article-type scoring factor for transparency", () => {
    const r = computeImportance({
      articleType: "REVIEW",
      isControlled: false,
      isMulticenter: false,
      isMultinational: false,
      isBlinded: false,
      journalTier: "UNRANKED",
      title: "t",
    });
    expect(r.factors.length).toBeGreaterThan(0);
    expect(r.factors[0].factor).toBe("Çalışma tipi");
  });

  it("gives journal prestige only a modest weight relative to evidence quality", () => {
    const highTierWeakEvidence = computeImportance({
      articleType: "CASE_REPORT",
      isControlled: false,
      isMulticenter: false,
      isMultinational: false,
      isBlinded: false,
      journalTier: "A",
      title: "t",
    });
    const lowTierStrongEvidence = computeImportance({
      articleType: "RCT_PHASE_3",
      isControlled: true,
      isMulticenter: true,
      isMultinational: true,
      isBlinded: true,
      sampleSize: 5000,
      journalTier: "UNRANKED",
      title: "t",
    });
    expect(lowTierStrongEvidence.score).toBeGreaterThan(highTierWeakEvidence.score);
  });
});

describe("derivePracticeImpact", () => {
  it("marks guidelines as YES", () => {
    const r = derivePracticeImpact("GUIDELINE", 40);
    expect(r.practiceImpact).toBe("YES");
  });

  it("never infers YES from a high-scoring RCT alone (conservative by design)", () => {
    const r = derivePracticeImpact("RCT_PHASE_3", 99);
    expect(r.practiceImpact).not.toBe("YES");
  });

  it("returns UNCLEAR for weak/ambiguous evidence rather than speculating", () => {
    const r = derivePracticeImpact("RETROSPECTIVE_COHORT", 20);
    expect(r.practiceImpact).toBe("UNCLEAR");
  });

  it("always includes a non-empty reason", () => {
    const r = derivePracticeImpact("META_ANALYSIS", 80);
    expect(r.practiceImpactReason.length).toBeGreaterThan(0);
  });
});
