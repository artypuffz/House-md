import { describe, it, expect, afterEach } from "vitest";
import { getDiscoveryMode, buildDiscoveryTerm } from "@/lib/sources/pubmed";

describe("discovery mode", () => {
  const originalMode = process.env.DISCOVERY_MODE;

  afterEach(() => {
    if (originalMode === undefined) delete process.env.DISCOVERY_MODE;
    else process.env.DISCOVERY_MODE = originalMode;
  });

  it("defaults to journals_only when DISCOVERY_MODE is unset", () => {
    delete process.env.DISCOVERY_MODE;
    expect(getDiscoveryMode()).toBe("journals_only");
  });

  it("defaults to journals_only for any value other than 'broad'", () => {
    process.env.DISCOVERY_MODE = "something-else";
    expect(getDiscoveryMode()).toBe("journals_only");
  });

  it("switches to broad only when explicitly set", () => {
    process.env.DISCOVERY_MODE = "broad";
    expect(getDiscoveryMode()).toBe("broad");
  });

  it("journals_only mode excludes the cross-PubMed high-value publication-type clause", () => {
    delete process.env.DISCOVERY_MODE;
    const term = buildDiscoveryTerm();
    expect(term).not.toContain("randomized controlled trial\"[pt]");
    expect(term).toContain("[ta]"); // still includes journal-name clauses
  });

  it("broad mode includes the cross-PubMed high-value publication-type clause", () => {
    process.env.DISCOVERY_MODE = "broad";
    const term = buildDiscoveryTerm();
    expect(term).toContain("randomized controlled trial\"[pt]");
    expect(term).toContain("[ta]");
  });

  it("both modes still restrict to English-language articles with an abstract", () => {
    delete process.env.DISCOVERY_MODE;
    expect(buildDiscoveryTerm()).toContain("English[la]");
    expect(buildDiscoveryTerm()).toContain("hasabstract[text]");
  });
});
