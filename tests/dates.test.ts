import { describe, it, expect } from "vitest";
import { computeCanonicalPublicationDate, isoWeekStart, isoWeekLabel } from "@/lib/normalize/dates";

describe("computeCanonicalPublicationDate", () => {
  it("prefers the electronic publication date over print/index dates", () => {
    const d = computeCanonicalPublicationDate({
      electronicPublicationDate: "2026-01-05",
      printPublicationDate: "2026-02-01",
      pubmedIndexDate: "2026-02-10",
    });
    expect(d.toISOString().slice(0, 10)).toBe("2026-01-05");
  });

  it("falls back to the earliest available date when electronic date is missing", () => {
    const d = computeCanonicalPublicationDate({
      printPublicationDate: "2026-03-01",
      pubmedIndexDate: "2026-02-10",
    });
    expect(d.toISOString().slice(0, 10)).toBe("2026-02-10");
  });

  it("does not treat a later print date as making the article 'new' again", () => {
    const first = computeCanonicalPublicationDate({ electronicPublicationDate: "2026-01-05" });
    const second = computeCanonicalPublicationDate({
      electronicPublicationDate: "2026-01-05",
      printPublicationDate: "2026-06-01", // print issue assigned later
    });
    expect(first.getTime()).toBe(second.getTime());
  });

  it("throws when no usable date is present", () => {
    expect(() => computeCanonicalPublicationDate({})).toThrow();
  });

  it("uses the earliest of Crossref and PubMed dates", () => {
    const d = computeCanonicalPublicationDate({
      electronicPublicationDate: "2026-01-10",
      crossrefPublishedOnline: "2026-01-02",
    });
    expect(d.toISOString().slice(0, 10)).toBe("2026-01-02");
  });
});

describe("isoWeekStart", () => {
  it("returns the Monday of the ISO week for a mid-week date", () => {
    // 2026-08-14 is a Friday
    const monday = isoWeekStart(new Date("2026-08-14T12:00:00Z"));
    expect(monday.toISOString().slice(0, 10)).toBe("2026-08-10");
  });

  it("returns the same date when given a Monday", () => {
    const monday = isoWeekStart(new Date("2026-08-10T00:00:00Z"));
    expect(monday.toISOString().slice(0, 10)).toBe("2026-08-10");
  });

  it("handles Sunday correctly (belongs to the preceding Monday's week)", () => {
    const monday = isoWeekStart(new Date("2026-08-16T23:00:00Z"));
    expect(monday.toISOString().slice(0, 10)).toBe("2026-08-10");
  });
});

describe("isoWeekLabel", () => {
  it("formats a same-month week range", () => {
    const label = isoWeekLabel(new Date("2026-08-10T00:00:00Z"));
    expect(label).toContain("Ağustos 2026");
    expect(label).toContain("10");
    expect(label).toContain("16");
  });
});
