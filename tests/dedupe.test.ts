import { describe, it, expect } from "vitest";
import { findDuplicate, type ExistingArticleLite } from "@/lib/dedupe";

const existing: ExistingArticleLite[] = [
  { id: "1", pmid: "1000", doi: "10.1000/a", title: "A Trial of Drug X in Heart Failure", journal: "NEJM" },
  { id: "2", pmid: "1001", doi: null, title: "Outcomes After Stroke", journal: "Lancet" },
];

describe("findDuplicate", () => {
  it("matches by PMID first", () => {
    const dup = findDuplicate({ pmid: "1000", doi: "10.9999/different", title: "Different title", journal: "Different" }, existing);
    expect(dup?.id).toBe("1");
  });

  it("matches by DOI when PMID differs or is absent", () => {
    const dup = findDuplicate({ pmid: "9999", doi: "10.1000/A", title: "Different title", journal: "Different" }, existing);
    expect(dup?.id).toBe("1");
  });

  it("falls back to normalized title + journal", () => {
    const dup = findDuplicate(
      { title: "A Trial of Drug X in Heart Failure!", journal: "nejm" },
      existing
    );
    expect(dup?.id).toBe("1");
  });

  it("does not match distinct articles with similar-but-different titles", () => {
    const dup = findDuplicate(
      { title: "A Trial of Drug Y in Heart Failure", journal: "NEJM" },
      existing
    );
    expect(dup).toBeUndefined();
  });

  it("returns undefined when nothing matches", () => {
    const dup = findDuplicate({ pmid: "5555", doi: "10.5/x", title: "Something New", journal: "JAMA" }, existing);
    expect(dup).toBeUndefined();
  });
});
