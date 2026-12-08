-- AlterTable
ALTER TABLE "news_articles" ADD COLUMN     "clubIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "sourceName" TEXT,
ADD COLUMN     "sourceUrl" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "news_articles_sourceUrl_key" ON "news_articles"("sourceUrl");
