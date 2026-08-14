import { describe, it, expect } from "vitest";
import { parsePubmedXmlDocument } from "@/lib/sources/pubmed";

const SAMPLE_XML = `<?xml version="1.0"?>
<PubmedArticleSet>
  <PubmedArticle>
    <MedlineCitation>
      <PMID>12345678</PMID>
      <Article>
        <ArticleTitle>Efficacy of Drug X in Heart Failure</ArticleTitle>
        <Abstract>
          <AbstractText Label="BACKGROUND">Heart failure is common.</AbstractText>
          <AbstractText Label="METHODS">We randomized 500 patients.</AbstractText>
          <AbstractText Label="RESULTS">Drug X reduced events (hazard ratio, 0.7).</AbstractText>
          <AbstractText Label="CONCLUSIONS">Drug X is effective.</AbstractText>
        </Abstract>
        <Journal>
          <Title>New England Journal of Medicine</Title>
          <ISOAbbreviation>N Engl J Med</ISOAbbreviation>
          <JournalIssue>
            <PubDate><Year>2026</Year><Month>Feb</Month><Day>10</Day></PubDate>
          </JournalIssue>
        </Journal>
        <ArticleDate DateType="Electronic"><Year>2026</Year><Month>01</Month><Day>15</Day></ArticleDate>
        <Language>eng</Language>
        <AuthorList>
          <Author><LastName>Smith</LastName><ForeName>Jane</ForeName></Author>
          <Author><CollectiveName>Study Group</CollectiveName></Author>
        </AuthorList>
        <PublicationTypeList>
          <PublicationType>Randomized Controlled Trial</PublicationType>
          <PublicationType>Clinical Trial, Phase III</PublicationType>
        </PublicationTypeList>
        <ELocationID EIdType="doi">10.1056/NEJMoa2026001</ELocationID>
      </Article>
      <MeshHeadingList>
        <MeshHeading><DescriptorName>Heart Failure</DescriptorName></MeshHeading>
      </MeshHeadingList>
    </MedlineCitation>
    <PubmedData>
      <History>
        <PubMedPubDate PubStatus="pubmed"><Year>2026</Year><Month>1</Month><Day>20</Day></PubMedPubDate>
      </History>
      <ArticleIdList>
        <ArticleId IdType="pubmed">12345678</ArticleId>
        <ArticleId IdType="doi">10.1056/NEJMoa2026001</ArticleId>
        <ArticleId IdType="pmc">PMC1234567</ArticleId>
      </ArticleIdList>
    </PubmedData>
  </PubmedArticle>
</PubmedArticleSet>`;

describe("parsePubmedXmlDocument", () => {
  it("parses a single-article PubMed efetch XML document", () => {
    const records = parsePubmedXmlDocument(SAMPLE_XML);
    expect(records).toHaveLength(1);

    const r = records[0];
    expect(r.pmid).toBe("12345678");
    expect(r.doi).toBe("10.1056/nejmoa2026001");
    expect(r.pmcid).toBe("PMC1234567");
    expect(r.title).toBe("Efficacy of Drug X in Heart Failure");
    expect(r.journal).toBe("New England Journal of Medicine");
    expect(r.language).toBe("eng");
    expect(r.electronicPublicationDate).toBe("2026-01-15");
    expect(r.printPublicationDate).toBe("2026-02-10");
    expect(r.pubmedIndexDate).toBe("2026-01-20");
    expect(r.publicationTypes).toContain("Randomized Controlled Trial");
    expect(r.publicationTypes).toContain("Clinical Trial, Phase III");
    expect(r.meshTerms).toContain("Heart Failure");
  });

  it("extracts individual authors and collective/group names", () => {
    const records = parsePubmedXmlDocument(SAMPLE_XML);
    const authors = records[0].authors;
    expect(authors).toContainEqual({ fullName: "Jane Smith" });
    expect(authors.some((a) => a.fullName === "Study Group" && a.isCollective)).toBe(true);
  });

  it("builds a structured abstract with labeled sections", () => {
    const records = parsePubmedXmlDocument(SAMPLE_XML);
    const structured = records[0].abstractStructured;
    expect(structured).toBeDefined();
    const labels = structured!.map((s) => s.label);
    expect(labels).toEqual(["BACKGROUND", "METHODS", "RESULTS", "CONCLUSIONS"]);
  });

  it("returns an empty array for a document with no articles", () => {
    const records = parsePubmedXmlDocument("<PubmedArticleSet></PubmedArticleSet>");
    expect(records).toEqual([]);
  });
});
