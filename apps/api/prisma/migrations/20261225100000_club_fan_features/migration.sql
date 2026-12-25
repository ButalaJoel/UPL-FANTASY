-- Alerts for followed clubs: which kinds each fan wants (all of them until they choose).
ALTER TABLE "users" ADD COLUMN "clubAlertTypes" TEXT[] DEFAULT ARRAY['REMINDER', 'LINEUPS', 'KICK_OFF', 'GOALS', 'RED_CARDS', 'FULL_TIME', 'NEWS']::TEXT[];

-- A key per alert ("ft:<fixture>") so the same alert can never reach a fan twice.
ALTER TABLE "notifications" ADD COLUMN "key" TEXT;
CREATE UNIQUE INDEX "notifications_userId_key_key" ON "notifications"("userId", "key");

-- Fan vote for the Team of the Week: one eleven per fan per gameweek.
CREATE TABLE "fan_team_votes" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "gameweekId" TEXT NOT NULL,
    "playerIds" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fan_team_votes_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "fan_team_votes_gameweekId_idx" ON "fan_team_votes"("gameweekId");
CREATE UNIQUE INDEX "fan_team_votes_userId_gameweekId_key" ON "fan_team_votes"("userId", "gameweekId");
ALTER TABLE "fan_team_votes" ADD CONSTRAINT "fan_team_votes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "fan_team_votes" ADD CONSTRAINT "fan_team_votes_gameweekId_fkey" FOREIGN KEY ("gameweekId") REFERENCES "gameweeks"("id") ON DELETE CASCADE ON UPDATE CASCADE;
