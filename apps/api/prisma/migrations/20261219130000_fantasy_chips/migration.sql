-- CreateEnum
CREATE TYPE "ChipType" AS ENUM ('BENCH_BOOST', 'TRIPLE_CAPTAIN');

-- CreateTable
CREATE TABLE "fantasy_chips" (
    "id" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "chip" "ChipType" NOT NULL,
    "gameweekNumber" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fantasy_chips_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "fantasy_chips_gameweekNumber_idx" ON "fantasy_chips"("gameweekNumber");

-- CreateIndex
CREATE UNIQUE INDEX "fantasy_chips_teamId_chip_key" ON "fantasy_chips"("teamId", "chip");

-- AddForeignKey
ALTER TABLE "fantasy_chips" ADD CONSTRAINT "fantasy_chips_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "fantasy_teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;
