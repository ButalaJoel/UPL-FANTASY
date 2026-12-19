-- AlterTable
ALTER TABLE "fantasy_leagues" ADD COLUMN     "clubId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "fantasy_leagues_seasonId_clubId_key" ON "fantasy_leagues"("seasonId", "clubId");

-- AddForeignKey
ALTER TABLE "fantasy_leagues" ADD CONSTRAINT "fantasy_leagues_clubId_fkey" FOREIGN KEY ("clubId") REFERENCES "clubs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

