import { describe, it, expect } from "vitest";
import { classifyOutcomeType } from "@/lib/outcomeClassification";

describe("classifyOutcomeType", () => {
  it("classifies a labeled outcome section mentioning death/hospitalization as HARD_CLINICAL", () => {
    const r = classifyOutcomeType({
      abstractStructured: [
        { label: "PRIMARY OUTCOME", text: "The composite of cardiovascular death or hospitalization." },
      ],
    });
    expect(r).toBe("HARD_CLINICAL");
  });

  it("classifies a labeled outcome section mentioning LDL/biomarker as SURROGATE", () => {
    const r = classifyOutcomeType({
      abstractStructured: [{ label: "MAIN OUTCOME MEASURES", text: "Change in LDL cholesterol from baseline." }],
    });
    expect(r).toBe("SURROGATE");
  });

  it("extracts an explicit 'primary outcome was ...' sentence from unstructured abstract text", () => {
    const r = classifyOutcomeType({
      abstract:
        "This trial enrolled 500 patients. The primary outcome was all-cause mortality at 12 months. Secondary outcomes included quality of life.",
    });
    expect(r).toBe("HARD_CLINICAL");
  });

  it("returns UNCLEAR when the primary outcome can't be isolated (no labeled section, no explicit sentence)", () => {
    const r = classifyOutcomeType({
      abstract: "Mortality is a major concern in this disease. We studied a new biomarker assay.",
    });
    expect(r).toBe("UNCLEAR");
  });

  it("returns UNCLEAR when the isolated outcome text matches both categories (ambiguous)", () => {
    const r = classifyOutcomeType({
      abstractStructured: [
        { label: "PRIMARY OUTCOME", text: "A composite of mortality and change in LDL cholesterol." },
      ],
    });
    expect(r).toBe("UNCLEAR");
  });

  it("returns UNCLEAR when no primary outcome info is available at all", () => {
    expect(classifyOutcomeType({})).toBe("UNCLEAR");
  });

  it("does not misclassify based on background/rationale text mentioning mortality", () => {
    // Regression guard: the primary endpoint here is a biomarker, but the
    // background paragraph mentions "mortality" — the classifier must not
    // pick that up since it's outside the isolated primary-outcome text.
    const r = classifyOutcomeType({
      abstract:
        "BACKGROUND: This disease carries high mortality. METHODS: We conducted a trial. " +
        "The primary endpoint was change in HbA1c from baseline.",
    });
    expect(r).toBe("SURROGATE");
  });
});
