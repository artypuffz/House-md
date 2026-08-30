import { describe, it, expect } from "vitest";
import { buildSummaryInputFromPubmedRecord } from "@/lib/ingestion/summaryInput";
import type { PubmedArticleRecord } from "@/lib/sources/pubmed";
import type { OpenAccessFullText } from "@/lib/sources/europepmc";

const baseRecord: PubmedArticleRecord = {
  pmid: "123",
  doi: "10.1000/x",
  title: "A Trial of Drug X",
  abstract: "CONCLUSIONS: Drug X worked.",
  abstractStructured: [{ label: "CONCLUSIONS", text: "Drug X worked." }],
  journal: "Some Journal",
  authors: [],
  publicationTypes: ["Randomized Controlled Trial"],
  meshTerms: [],
};

describe("buildSummaryInputFromPubmedRecord full-text merging", () => {
  it("passes through abstract-only sections when no full text is available", () => {
    const input = buildSummaryInputFromPubmedRecord({
      record: baseRecord,
      journalTier: "A",
      articleType: "RCT",
    });
    expect(input.abstractStructured).toEqual([{ label: "CONCLUSIONS", text: "Drug X worked." }]);
    expect(input.openAccessFullText).toBeUndefined();
  });

  it("appends full-text sections after abstract sections, keeping abstract's own conclusion first", () => {
    const fullText: OpenAccessFullText = {
      rawText: "Introduction: ... Limitations: The sample was small.",
      sections: [
        { label: "Introduction", text: "Background info." },
        { label: "Limitations", text: "The sample was small." },
      ],
    };

    const input = buildSummaryInputFromPubmedRecord({
      record: baseRecord,
      journalTier: "A",
      articleType: "RCT",
      fullText,
    });

    expect(input.abstractStructured).toEqual([
      { label: "CONCLUSIONS", text: "Drug X worked." }, // abstract section first
      { label: "Introduction", text: "Background info." },
      { label: "Limitations", text: "The sample was small." },
    ]);
    expect(input.openAccessFullText).toBe(fullText.rawText);
  });

  it("still works when the record has no abstractStructured at all", () => {
    const recordWithoutStructured: PubmedArticleRecord = { ...baseRecord, abstractStructured: undefined };
    const fullText: OpenAccessFullText = {
      rawText: "raw",
      sections: [{ label: "Results", text: "Positive result." }],
    };

    const input = buildSummaryInputFromPubmedRecord({
      record: recordWithoutStructured,
      journalTier: "UNRANKED",
      articleType: "OTHER",
      fullText,
    });

    expect(input.abstractStructured).toEqual([{ label: "Results", text: "Positive result." }]);
  });
});
