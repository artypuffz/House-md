import { describe, it, expect } from "vitest";
import { extractArrNnt } from "@/lib/statistics";

describe("extractArrNnt", () => {
  it("computes ARR and NNT (benefit direction) from a clear 'occurred in X% ... versus Y%' sentence", () => {
    const text =
      "The primary composite outcome occurred in 14.9% of the Drug X group versus 19.8% of the placebo group.";
    const r = extractArrNnt(text);
    expect(r).toBeDefined();
    expect(r!.treatmentRatePercent).toBe(14.9);
    expect(r!.controlRatePercent).toBe(19.8);
    expect(r!.arrPercentPoints).toBeCloseTo(4.9, 5);
    expect(r!.direction).toBe("BENEFIT");
    expect(r!.nnt).toBe(Math.ceil(100 / 4.9));
  });

  it("computes HARM direction when the first (treatment) rate is higher", () => {
    const text = "Adverse events occurred in 22% of the treatment group vs 8% of the control group.";
    const r = extractArrNnt(text);
    expect(r).toBeDefined();
    expect(r!.direction).toBe("HARM");
  });

  it("handles simple 'occurred in X% vs Y%' phrasing without group/arm words", () => {
    const text = "Hospitalization occurred in 45.0% vs 30.0%.";
    const r = extractArrNnt(text);
    expect(r).toBeDefined();
    expect(r!.treatmentRatePercent).toBe(45.0);
    expect(r!.controlRatePercent).toBe(30.0);
  });

  it("returns undefined when no comparable rates are present", () => {
    expect(extractArrNnt("This is a systematic review with no event rates reported.")).toBeUndefined();
  });

  it("returns undefined when the text has multiple ambiguous candidate matches", () => {
    const text =
      "Outcome A occurred in 10% versus 15%. A secondary outcome B occurred in 5% versus 8% in a subgroup.";
    expect(extractArrNnt(text)).toBeUndefined();
  });

  it("returns undefined for an empty/undefined abstract", () => {
    expect(extractArrNnt(undefined)).toBeUndefined();
    expect(extractArrNnt("")).toBeUndefined();
  });

  it("returns undefined when the absolute difference is too small to be meaningful", () => {
    const text = "The event occurred in 20.05% versus 20.02% of patients.";
    expect(extractArrNnt(text)).toBeUndefined();
  });

  it("does NOT compute a (potentially backwards) NNT/NNH for reduction/response percentages without an event-occurrence trigger", () => {
    // Regression guard: these describe a continuous improvement/response
    // metric where a HIGHER percentage is BETTER (e.g. % reduction in a
    // biomarker, % of patients responding to treatment) — not a binary
    // adverse/composite event where higher is worse. Computing NNT/NNH
    // here would get the direction backwards and actively mislead, so the
    // extractor must require an explicit "occurred in" style anchor and
    // skip these entirely.
    expect(extractArrNnt("Lp(a) levels were reduced by 68% versus 4% in the placebo group.")).toBeUndefined();
    expect(extractArrNnt("The response rate was 45.0% vs 30.0%.")).toBeUndefined();
    expect(extractArrNnt("Tumor size decreased by 30% compared with 10%.")).toBeUndefined();
  });
});
