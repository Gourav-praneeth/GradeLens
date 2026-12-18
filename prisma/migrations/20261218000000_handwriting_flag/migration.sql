-- AlterTable
ALTER TABLE "Submission" ADD COLUMN "handwrittenReason" TEXT;
ALTER TABLE "Submission" ADD COLUMN "handwrittenClearedAt" TIMESTAMP(3);
ALTER TABLE "Submission" ADD COLUMN "handwrittenClearedById" TEXT;

-- AddForeignKey
ALTER TABLE "Submission" ADD CONSTRAINT "Submission_handwrittenClearedById_fkey" FOREIGN KEY ("handwrittenClearedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Existing PDFs with no selectable text are treated as handwritten or scanned.
UPDATE "Submission"
SET "handwrittenReason" = 'The PDF has no selectable text.'
WHERE "extractedText" = '' AND lower("originalName") LIKE '%.pdf';
