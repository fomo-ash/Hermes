-- Keep stable object metadata for new attachments.
ALTER TABLE "MessageAttachment"
  ADD COLUMN "storageProvider" TEXT NOT NULL DEFAULT 'S3',
  ADD COLUMN "bucket" TEXT,
  ADD COLUMN "region" TEXT,
  ALTER COLUMN "fileUrl" DROP NOT NULL;
