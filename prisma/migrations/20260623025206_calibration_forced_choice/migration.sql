-- AlterTable
ALTER TABLE "CalibrationAnswer" ADD COLUMN     "choice" TEXT;

-- AlterTable
ALTER TABLE "CalibrationProbe" ADD COLUMN     "kind" TEXT NOT NULL DEFAULT 'binary',
ADD COLUMN     "options" JSONB;
