import { describe, it, expect } from "vitest";
import { normalizeDoi, normalizeTitle } from "@/lib/normalize/doi";

describe("normalizeDoi", () => {
  it("lowercases and trims", () => {
    expect(normalizeDoi(" 10.1056/NEJMoa2026 ")).toBe("10.1056/nejmoa2026");
  });

  it("strips https://doi.org/ prefix", () => {
    expect(normalizeDoi("https://doi.org/10.1056/NEJMoa2026")).toBe("10.1056/nejmoa2026");
  });

  it("strips http://dx.doi.org/ prefix", () => {
    expect(normalizeDoi("http://dx.doi.org/10.1056/NEJMoa2026")).toBe("10.1056/nejmoa2026");
  });

  it("strips a doi: prefix", () => {
    expect(normalizeDoi("doi:10.1056/NEJMoa2026")).toBe("10.1056/nejmoa2026");
  });

  it("returns undefined for empty/undefined input", () => {
    expect(normalizeDoi(undefined)).toBeUndefined();
    expect(normalizeDoi("")).toBeUndefined();
  });

  it("two differently-formatted DOIs for the same article normalize identically", () => {
    const a = normalizeDoi("https://doi.org/10.1056/NEJMoa2026");
    const b = normalizeDoi("DOI:10.1056/NEJMoa2026");
    expect(a).toBe(b);
  });
});

describe("normalizeTitle", () => {
  it("lowercases, strips punctuation, and collapses whitespace", () => {
    expect(normalizeTitle("A Phase III Trial: Drug X vs. Placebo")).toBe(
      "a phase iii trial drug x vs placebo"
    );
  });

  it("produces the same result regardless of extra whitespace/punctuation", () => {
    const a = normalizeTitle("Heart Failure Outcomes  in  Adults");
    const b = normalizeTitle("Heart Failure Outcomes in Adults!");
    expect(a).toBe(b);
  });
});
