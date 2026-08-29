import { describe, it, expect } from "vitest";
import { classifyFunding } from "@/lib/fundingClassification";

describe("classifyFunding", () => {
  it("classifies a JATS funding statement mentioning a known pharma company as INDUSTRY", () => {
    const r = classifyFunding({ fundingStatementFromFullText: "Pfizer Inc." });
    expect(r.classification).toBe("INDUSTRY");
    expect(r.rawText).toBe("Pfizer Inc.");
  });

  it("classifies a JATS funding statement mentioning NIH as PUBLIC_NONPROFIT", () => {
    const r = classifyFunding({ fundingStatementFromFullText: "National Institutes of Health" });
    expect(r.classification).toBe("PUBLIC_NONPROFIT");
  });

  it("classifies MIXED when both industry and public funders are present", () => {
    const r = classifyFunding({
      fundingStatementFromFullText: "This work was funded by Novartis and the National Institutes of Health.",
    });
    expect(r.classification).toBe("MIXED");
  });

  it("prefers the full-text funding statement over an abstract-derived one", () => {
    const r = classifyFunding({
      fundingStatementFromFullText: "Wellcome Trust",
      abstract: "This study was funded by Pfizer.",
    });
    expect(r.classification).toBe("PUBLIC_NONPROFIT");
    expect(r.rawText).toBe("Wellcome Trust");
  });

  it("falls back to a regex match on the abstract when no full text is available", () => {
    const r = classifyFunding({ abstract: "This trial was supported by the National Institutes of Health." });
    expect(r.classification).toBe("PUBLIC_NONPROFIT");
    expect(r.rawText).toContain("National Institutes of Health");
  });

  it("returns UNKNOWN with the raw text when a funding statement exists but doesn't match known patterns", () => {
    const r = classifyFunding({ fundingStatementFromFullText: "The Local Research Grant Committee" });
    expect(r.classification).toBe("UNKNOWN");
    expect(r.rawText).toBe("The Local Research Grant Committee");
  });

  it("returns UNKNOWN with no raw text when nothing is found anywhere", () => {
    const r = classifyFunding({ abstract: "This is an abstract with no funding statement." });
    expect(r.classification).toBe("UNKNOWN");
    expect(r.rawText).toBeUndefined();
  });
});
