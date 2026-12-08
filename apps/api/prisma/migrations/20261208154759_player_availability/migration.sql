-- AlterEnum
ALTER TYPE "PlayerStatus" ADD VALUE 'ILL';

-- AlterTable
ALTER TABLE "players" ADD COLUMN     "chanceOfPlaying" INTEGER,
ADD COLUMN     "expectedReturn" TIMESTAMP(3),
ADD COLUMN     "seasonStats" JSONB,
ADD COLUMN     "statusUpdatedAt" TIMESTAMP(3),
ADD COLUMN     "suspensionMatches" INTEGER NOT NULL DEFAULT 0;
