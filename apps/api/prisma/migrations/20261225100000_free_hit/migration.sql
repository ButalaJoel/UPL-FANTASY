-- Free Hit chip: unlimited transfers for one gameweek, then the squad goes back to the saved one.
ALTER TYPE "ChipType" ADD VALUE 'FREE_HIT';
ALTER TABLE "fantasy_chips" ADD COLUMN "savedSquad" JSONB;
ALTER TABLE "fantasy_transfers" ADD COLUMN "isFreeHit" BOOLEAN NOT NULL DEFAULT false;
