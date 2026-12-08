-- Fans can follow clubs and players.
ALTER TABLE "users" ADD COLUMN "followedClubIds" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "users" ADD COLUMN "followedPlayerIds" TEXT[] DEFAULT ARRAY[]::TEXT[];
