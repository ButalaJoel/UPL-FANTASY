-- CreateTable
CREATE TABLE "fan_votes" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "gameweekId" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fan_votes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "fan_votes_gameweekId_playerId_idx" ON "fan_votes"("gameweekId", "playerId");

-- CreateIndex
CREATE UNIQUE INDEX "fan_votes_userId_gameweekId_key" ON "fan_votes"("userId", "gameweekId");

-- AddForeignKey
ALTER TABLE "fan_votes" ADD CONSTRAINT "fan_votes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fan_votes" ADD CONSTRAINT "fan_votes_gameweekId_fkey" FOREIGN KEY ("gameweekId") REFERENCES "gameweeks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fan_votes" ADD CONSTRAINT "fan_votes_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "players"("id") ON DELETE CASCADE ON UPDATE CASCADE;

