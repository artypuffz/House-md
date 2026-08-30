import { describe, it, expect, vi, afterEach } from "vitest";

// This sandbox's network egress policy blocks www.ebi.ac.uk, so the real
// HTTP call is mocked — this verifies JATS parsing/truncation logic, which
// is what can actually break in code review without ever hitting the
// network. The endpoint itself (Europe PMC's fullTextXML) is only ever
// used for articles in their own open-access subset — never a scrape of a
// publisher site.

const SAMPLE_JATS = `<?xml version="1.0"?>
<article>
  <front>
    <article-meta>
      <title-group><article-title>A Study</article-title></title-group>
      <funding-group>
        <award-group>
          <funding-source>Pfizer</funding-source>
        </award-group>
        <award-group>
          <funding-source>National Institutes of Health</funding-source>
        </award-group>
      </funding-group>
    </article-meta>
  </front>
  <body>
    <sec sec-type="intro">
      <title>Introduction</title>
      <p>Heart failure affects millions of patients worldwide.</p>
    </sec>
    <sec sec-type="methods">
      <title>Methods</title>
      <p>We conducted a multicenter randomized trial with 5000 patients.</p>
      <sec>
        <title>Statistical Analysis</title>
        <p>We used a Cox proportional hazards model.</p>
      </sec>
    </sec>
    <sec sec-type="results">
      <title>Results</title>
      <p>The <bold>primary outcome</bold> occurred less often in the treatment group (HR 0.74).</p>
    </sec>
    <sec>
      <title>Limitations</title>
      <p>The trial excluded patients over 85 years old.</p>
    </sec>
    <sec sec-type="conclusions">
      <title>Conclusion</title>
      <p>Drug X reduced the composite outcome.</p>
    </sec>
  </body>
  <back><ref-list><title>References</title></ref-list></back>
</article>`;

function mockXmlResponse(xml: string, ok = true) {
  return { ok, status: ok ? 200 : 404, text: async () => xml };
}

describe("fetchEuropePmcFullText", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("parses JATS body sections including a nested subsection, excluding back matter", async () => {
    global.fetch = vi.fn().mockResolvedValue(mockXmlResponse(SAMPLE_JATS)) as unknown as typeof fetch;

    const { fetchEuropePmcFullText } = await import("@/lib/sources/europepmc");
    const result = await fetchEuropePmcFullText("PMC1234567");

    expect(result).toBeDefined();
    const labels = result!.sections.map((s) => s.label);
    expect(labels).toContain("Introduction");
    expect(labels).toContain("Methods");
    expect(labels).toContain("Statistical Analysis"); // nested <sec> flattened
    expect(labels).toContain("Results");
    expect(labels).toContain("Limitations");
    expect(labels).toContain("Conclusion");
    expect(labels).not.toContain("References"); // back matter excluded

    const limitations = result!.sections.find((s) => s.label === "Limitations");
    expect(limitations?.text).toContain("excluded patients over 85");
  });

  it("extracts a funding statement from JATS <funding-group>", async () => {
    global.fetch = vi.fn().mockResolvedValue(mockXmlResponse(SAMPLE_JATS)) as unknown as typeof fetch;

    const { fetchEuropePmcFullText } = await import("@/lib/sources/europepmc");
    const result = await fetchEuropePmcFullText("PMC1234567");

    expect(result?.fundingStatement).toContain("Pfizer");
    expect(result?.fundingStatement).toContain("National Institutes of Health");
  });

  it("leaves fundingStatement undefined when there's no <funding-group>", async () => {
    const xmlWithoutFunding = `<article><body><sec><title>Results</title><p>Some result.</p></sec></body></article>`;
    global.fetch = vi.fn().mockResolvedValue(mockXmlResponse(xmlWithoutFunding)) as unknown as typeof fetch;

    const { fetchEuropePmcFullText } = await import("@/lib/sources/europepmc");
    const result = await fetchEuropePmcFullText("PMC1234567");

    expect(result?.fundingStatement).toBeUndefined();
  });

  it("strips inline markup tags while keeping their text content", async () => {
    global.fetch = vi.fn().mockResolvedValue(mockXmlResponse(SAMPLE_JATS)) as unknown as typeof fetch;

    const { fetchEuropePmcFullText } = await import("@/lib/sources/europepmc");
    const result = await fetchEuropePmcFullText("PMC1234567");

    const results = result!.sections.find((s) => s.label === "Results");
    expect(results?.text).toContain("primary outcome");
    expect(results?.text).not.toContain("<bold>");
  });

  it("builds a raw text blob capped at a sane length for LLM prompts", async () => {
    const longParagraph = "x".repeat(20000);
    const longXml = `<article><body><sec><title>Results</title><p>${longParagraph}</p></sec></body></article>`;
    global.fetch = vi.fn().mockResolvedValue(mockXmlResponse(longXml)) as unknown as typeof fetch;

    const { fetchEuropePmcFullText } = await import("@/lib/sources/europepmc");
    const result = await fetchEuropePmcFullText("PMC9999999");

    expect(result!.rawText.length).toBeLessThanOrEqual(14000);
  });

  it("returns undefined when the article has no <body> (not actually available)", async () => {
    global.fetch = vi
      .fn()
      .mockResolvedValue(mockXmlResponse("<article><front></front></article>")) as unknown as typeof fetch;

    const { fetchEuropePmcFullText } = await import("@/lib/sources/europepmc");
    const result = await fetchEuropePmcFullText("PMC0000000");

    expect(result).toBeUndefined();
  });

  it("returns undefined (not a throw) on an HTTP error", async () => {
    global.fetch = vi.fn().mockResolvedValue(mockXmlResponse("", false)) as unknown as typeof fetch;

    const { fetchEuropePmcFullText } = await import("@/lib/sources/europepmc");
    const result = await fetchEuropePmcFullText("PMC0000000");

    expect(result).toBeUndefined();
  });

  it("returns undefined for an empty pmcid without making a network call", async () => {
    global.fetch = vi.fn() as unknown as typeof fetch;

    const { fetchEuropePmcFullText } = await import("@/lib/sources/europepmc");
    const result = await fetchEuropePmcFullText("");

    expect(result).toBeUndefined();
    expect(global.fetch).not.toHaveBeenCalled();
  });
});
