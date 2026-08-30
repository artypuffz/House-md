-- CreateTable
CREATE TABLE "Article" (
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
    "status" TEXT NOT NULL DEFAULT 'NORMAL',
    "statusNote" TEXT,
    "publisherUrl" TEXT,
    "pubmedUrl" TEXT,
    "openAccessUrl" TEXT,
    "isOpenAccess" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Author" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "fullName" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "ArticleAuthor" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "articleId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "isCorresponding" BOOLEAN,
    CONSTRAINT "ArticleAuthor_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ArticleAuthor_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "Author" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Specialty" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "ArticleSpecialty" (
    "articleId" TEXT NOT NULL,
    "specialtyId" TEXT NOT NULL,

    PRIMARY KEY ("articleId", "specialtyId"),
    CONSTRAINT "ArticleSpecialty_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ArticleSpecialty_specialtyId_fkey" FOREIGN KEY ("specialtyId") REFERENCES "Specialty" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Summary" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "articleId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerVersion" TEXT NOT NULL,
    "schemaVersion" INTEGER NOT NULL DEFAULT 1,
    "sourceType" TEXT NOT NULL,
    "bottomLine" TEXT NOT NULL,
    "whyItMatters" TEXT,
    "studyDesign" TEXT,
    "population" TEXT,
    "intervention" TEXT,
    "comparator" TEXT,
    "primaryOutcome" TEXT,
    "mainResults" TEXT,
    "clinicalTakeaway" TEXT,
    "limitations" TEXT,
    "isFallback" BOOLEAN NOT NULL DEFAULT true,
    "isCurrent" BOOLEAN NOT NULL DEFAULT true,
    "generatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Summary_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Bookmark" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "articleId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Bookmark_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ReadStatus" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "articleId" TEXT NOT NULL,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "readAt" DATETIME,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ReadStatus_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "IngestionRun" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'RUNNING',
    "triggeredBy" TEXT NOT NULL DEFAULT 'MANUAL',
    "candidatesFound" INTEGER NOT NULL DEFAULT 0,
    "parsed" INTEGER NOT NULL DEFAULT 0,
    "duplicates" INTEGER NOT NULL DEFAULT 0,
    "rejected" INTEGER NOT NULL DEFAULT 0,
    "summariesGenerated" INTEGER NOT NULL DEFAULT 0,
    "failures" INTEGER NOT NULL DEFAULT 0,
    "errorLogJson" TEXT NOT NULL DEFAULT '[]'
);

-- CreateTable
CREATE TABLE "SourceMetadata" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "articleId" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "rawJson" TEXT NOT NULL,
    "fetchedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SourceMetadata_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Article_pmid_key" ON "Article"("pmid");

-- CreateIndex
CREATE UNIQUE INDEX "Article_doi_key" ON "Article"("doi");

-- CreateIndex
CREATE INDEX "Article_canonicalPublicationDate_idx" ON "Article"("canonicalPublicationDate");

-- CreateIndex
CREATE INDEX "Article_publicationWeekStart_idx" ON "Article"("publicationWeekStart");

-- CreateIndex
CREATE INDEX "Article_importanceScore_idx" ON "Article"("importanceScore");

-- CreateIndex
CREATE INDEX "Article_importanceLabel_idx" ON "Article"("importanceLabel");

-- CreateIndex
CREATE INDEX "Article_journal_idx" ON "Article"("journal");

-- CreateIndex
CREATE INDEX "Author_normalizedName_idx" ON "Author"("normalizedName");

-- CreateIndex
CREATE INDEX "ArticleAuthor_articleId_idx" ON "ArticleAuthor"("articleId");

-- CreateIndex
CREATE INDEX "ArticleAuthor_authorId_idx" ON "ArticleAuthor"("authorId");

-- CreateIndex
CREATE UNIQUE INDEX "ArticleAuthor_articleId_authorId_key" ON "ArticleAuthor"("articleId", "authorId");

-- CreateIndex
CREATE UNIQUE INDEX "Specialty_slug_key" ON "Specialty"("slug");

-- CreateIndex
CREATE INDEX "ArticleSpecialty_specialtyId_idx" ON "ArticleSpecialty"("specialtyId");

-- CreateIndex
CREATE INDEX "Summary_articleId_idx" ON "Summary"("articleId");

-- CreateIndex
CREATE INDEX "Summary_articleId_isCurrent_idx" ON "Summary"("articleId", "isCurrent");

-- CreateIndex
CREATE UNIQUE INDEX "Bookmark_articleId_key" ON "Bookmark"("articleId");

-- CreateIndex
CREATE UNIQUE INDEX "ReadStatus_articleId_key" ON "ReadStatus"("articleId");

-- CreateIndex
CREATE UNIQUE INDEX "SourceMetadata_articleId_source_key" ON "SourceMetadata"("articleId", "source");
