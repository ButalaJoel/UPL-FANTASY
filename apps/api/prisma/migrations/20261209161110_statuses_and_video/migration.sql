-- CreateEnum
CREATE TYPE "StatusKind" AS ENUM ('PHOTO', 'VIDEO', 'TEXT');

-- AlterTable
ALTER TABLE "news_articles" ADD COLUMN     "videoUrl" TEXT;

-- CreateTable
CREATE TABLE "statuses" (
    "id" TEXT NOT NULL,
    "kind" "StatusKind" NOT NULL,
    "text" TEXT,
    "mediaUrl" TEXT,
    "background" TEXT,
    "clubId" TEXT,
    "linkUrl" TEXT,
    "authorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "statuses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "statuses_expiresAt_idx" ON "statuses"("expiresAt");

-- AddForeignKey
ALTER TABLE "statuses" ADD CONSTRAINT "statuses_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "clubs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "statuses" ADD CONSTRAINT "statuses_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
