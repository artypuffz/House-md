-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Article" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "pmid" TEXT,
    "pmcid" TEXT,
    "doi" TEXT,
    "title" TEXT NOT NULL,
    "abstract" TEXT,
    "abstractStructuredJson" TEXT,
    "journal" TEXT NOT NULL,
    "journalTier" TEXT NOT NULL DEFAULT 'UNRANKED',
    "publisher" TEXT,
    "language" TEXT,
    "canonicalPublicationDate" DATETIME NOT NULL,
    "electronicPublicationDate" DATETIME,
    "printPublicationDate" DATETIME,
    "pubmedIndexDate" DATETIME,
    "ingestionDate" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publicationWeekStart" DATETIME NOT NULL,
    "articleType" TEXT NOT NULL,
    "articleTypesRawJson" TEXT NOT NULL,
    "classificationConfidence" REAL,
    "sampleSize" INTEGER,
    "isMulticenter" BOOLEAN,
    "isMultinational" BOOLEAN,
    "importanceScore" REAL NOT NULL,
    "importanceLabel" TEXT NOT NULL,
    "scoringFactorsJson" TEXT NOT NULL,
    "practiceImpact" TEXT NOT NULL DEFAULT 'UNCLEAR',
    "practiceImpactReason" TEXT,
    "outcomeType" TEXT NOT NULL DEFAULT 'UNCLEAR',
    "arrPercent" REAL,
    "nntValue" INTEGER,
    "nntDirection" TEXT,
    "nntTreatmentRate" REAL,
    "nntControlRate" REAL,
    "fundingClassification" TEXT NOT NULL DEFAULT 'UNKNOWN',
    "fundingRawText" TEXT,
    "wasStoppedEarly" BOOLEAN NOT NULL DEFAULT false,
    "stoppedEarlyReason" TEXT,
    "status" TEXT NOT NULL DEFAULT 'NORMAL',
    "statusNote" TEXT,
    "publisherUrl" TEXT,
    "pubmedUrl" TEXT,
    "openAccessUrl" TEXT,
    "isOpenAccess" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Article" ("abstract", "abstractStructuredJson", "articleType", "articleTypesRawJson", "canonicalPublicationDate", "classificationConfidence", "createdAt", "doi", "electronicPublicationDate", "id", "importanceLabel", "importanceScore", "ingestionDate", "isMulticenter", "isMultinational", "isOpenAccess", "journal", "journalTier", "language", "openAccessUrl", "pmcid", "pmid", "practiceImpact", "practiceImpactReason", "printPublicationDate", "publicationWeekStart", "publisher", "publisherUrl", "pubmedIndexDate", "pubmedUrl", "sampleSize", "scoringFactorsJson", "status", "statusNote", "title", "updatedAt") SELECT "abstract", "abstractStructuredJson", "articleType", "articleTypesRawJson", "canonicalPublicationDate", "classificationConfidence", "createdAt", "doi", "electronicPublicationDate", "id", "importanceLabel", "importanceScore", "ingestionDate", "isMulticenter", "isMultinational", "isOpenAccess", "journal", "journalTier", "language", "openAccessUrl", "pmcid", "pmid", "practiceImpact", "practiceImpactReason", "printPublicationDate", "publicationWeekStart", "publisher", "publisherUrl", "pubmedIndexDate", "pubmedUrl", "sampleSize", "scoringFactorsJson", "status", "statusNote", "title", "updatedAt" FROM "Article";
DROP TABLE "Article";
ALTER TABLE "new_Article" RENAME TO "Article";
CREATE UNIQUE INDEX "Article_pmid_key" ON "Article"("pmid");
CREATE UNIQUE INDEX "Article_doi_key" ON "Article"("doi");
CREATE INDEX "Article_canonicalPublicationDate_idx" ON "Article"("canonicalPublicationDate");
CREATE INDEX "Article_publicationWeekStart_idx" ON "Article"("publicationWeekStart");
CREATE INDEX "Article_importanceScore_idx" ON "Article"("importanceScore");
CREATE INDEX "Article_importanceLabel_idx" ON "Article"("importanceLabel");
CREATE INDEX "Article_journal_idx" ON "Article"("journal");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
