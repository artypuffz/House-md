import { describe, it, expect } from "vitest";
import {
  classifyArticleType,
  extractSampleSize,
  detectMulticenter,
  detectMultinational,
  detectControlled,
  detectBlinded,
  detectEarlyStopping,
} from "@/lib/classification";

describe("classifyArticleType", () => {
  it("classifies a guideline with high confidence", () => {
    const r = classifyArticleType(["Practice Guideline"], "2026 Guideline for X", undefined);
    expect(r.articleType).toBe("GUIDELINE");
    expect(r.confidence).toBeGreaterThan(0.8);
  });

  it("classifies a phase III RCT distinctly from a generic RCT", () => {
    const phase3 = classifyArticleType(
      ["Randomized Controlled Trial", "Clinical Trial, Phase III"],
      "title",
      undefined
    );
    expect(phase3.articleType).toBe("RCT_PHASE_3");

    const generic = classifyArticleType(["Randomized Controlled Trial"], "title", undefined);
    expect(generic.articleType).toBe("RCT");
  });

  it("classifies meta-analyses and systematic reviews distinctly", () => {
    expect(classifyArticleType(["Meta-Analysis"], "t", undefined).articleType).toBe("META_ANALYSIS");
    expect(classifyArticleType(["Systematic Review"], "t", undefined).articleType).toBe("SYSTEMATIC_REVIEW");
  });

  it("classifies editorials/comments/case reports as low priority types", () => {
    expect(classifyArticleType(["Editorial"], "t", undefined).articleType).toBe("EDITORIAL");
    expect(classifyArticleType(["Comment"], "t", undefined).articleType).toBe("COMMENT");
    expect(classifyArticleType(["Case Reports"], "t", undefined).articleType).toBe("CASE_REPORT");
  });

  it("falls back to a low-confidence keyword match rather than guessing confidently", () => {
    const r = classifyArticleType([], "A cross-sectional analysis of risk factors", undefined);
    expect(r.articleType).toBe("CROSS_SECTIONAL");
    expect(r.confidence).toBeLessThan(0.6);
  });

  it("returns OTHER with low confidence when nothing matches", () => {
    const r = classifyArticleType([], "Some unrelated title", undefined);
    expect(r.articleType).toBe("OTHER");
    expect(r.confidence).toBeLessThanOrEqual(0.3);
  });
});

describe("extractSampleSize", () => {
  it("extracts 'n = 1,234' style sample sizes", () => {
    expect(extractSampleSize("We enrolled patients. N = 1,234 participants completed follow-up.")).toBe(1234);
  });

  it("extracts 'we randomized N patients' style sample sizes", () => {
    expect(extractSampleSize("We randomized 802 patients to receive drug or placebo.")).toBe(802);
  });

  it("returns undefined when no sample size is present", () => {
    expect(extractSampleSize("This is a review with no sample size mentioned.")).toBeUndefined();
  });

  it("returns undefined for missing abstract", () => {
    expect(extractSampleSize(undefined)).toBeUndefined();
  });
});

describe("design flag detectors", () => {
  it("detects multicenter from publication type or text", () => {
    expect(detectMulticenter(["Multicenter Study"], "")).toBe(true);
    expect(detectMulticenter([], "a multicenter trial")).toBe(true);
    expect(detectMulticenter([], "a single-center trial")).toBe(false);
  });

  it("detects multinational from text", () => {
    expect(detectMultinational("a multinational cohort")).toBe(true);
    expect(detectMultinational("a single-country study")).toBe(false);
  });

  it("detects controlled design", () => {
    expect(detectControlled("a placebo-controlled trial")).toBe(true);
    expect(detectControlled("an uncontrolled observational study")).toBe(false);
  });

  it("detects blinding but does not misclassify open-label as blinded", () => {
    expect(detectBlinded("a double-blind trial")).toBe(true);
    expect(detectBlinded("an open-label trial")).toBe(false);
  });
});

describe("detectEarlyStopping", () => {
  it("detects a trial stopped early for efficacy", () => {
    const r = detectEarlyStopping("The trial was stopped early for efficacy after the interim analysis.");
    expect(r.wasStoppedEarly).toBe(true);
    expect(r.reason).toBe("EFFICACY");
  });

  it("detects a trial stopped early for futility", () => {
    const r = detectEarlyStopping("The study was terminated early for futility.");
    expect(r.wasStoppedEarly).toBe(true);
    expect(r.reason).toBe("FUTILITY");
  });

  it("detects a trial stopped for safety concerns", () => {
    const r = detectEarlyStopping("Enrollment was halted early due to safety concerns in the treatment arm.");
    expect(r.wasStoppedEarly).toBe(true);
    expect(r.reason).toBe("SAFETY");
  });

  it("marks reason UNSPECIFIED when stopped early but no reason keyword is present", () => {
    const r = detectEarlyStopping("The trial was stopped early.");
    expect(r.wasStoppedEarly).toBe(true);
    expect(r.reason).toBe("UNSPECIFIED");
  });

  it("returns wasStoppedEarly=false for a trial that completed as planned", () => {
    const r = detectEarlyStopping("The trial completed enrollment and follow-up as planned.");
    expect(r.wasStoppedEarly).toBe(false);
    expect(r.reason).toBeUndefined();
  });
});
