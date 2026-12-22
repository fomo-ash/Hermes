-- Adds UploadIntent storage and state so direct S3 uploads can be verified before attachment to a message.

CREATE TYPE "UploadStatus" AS ENUM ('PENDING', 'READY', 'ATTACHED', 'REJECTED', 'EXPIRED');

CREATE TABLE "UploadIntent" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "storageProvider" TEXT NOT NULL DEFAULT 'S3',
    "bucket" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "temporaryKey" TEXT NOT NULL,
    "finalKey" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "declaredMimeType" TEXT NOT NULL,
    "verifiedMimeType" TEXT,
    "declaredSizeBytes" INTEGER NOT NULL,
    "actualSizeBytes" INTEGER,
    "status" "UploadStatus" NOT NULL DEFAULT 'PENDING',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "messageId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "UploadIntent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "UploadIntent_temporaryKey_key" ON "UploadIntent"("temporaryKey");
CREATE UNIQUE INDEX "UploadIntent_finalKey_key" ON "UploadIntent"("finalKey");
CREATE INDEX "UploadIntent_conversationId_status_idx" ON "UploadIntent"("conversationId", "status");
CREATE INDEX "UploadIntent_ownerId_status_idx" ON "UploadIntent"("ownerId", "status");
CREATE INDEX "UploadIntent_status_expiresAt_idx" ON "UploadIntent"("status", "expiresAt");
CREATE INDEX "UploadIntent_messageId_idx" ON "UploadIntent"("messageId");

ALTER TABLE "UploadIntent" ADD CONSTRAINT "UploadIntent_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "UploadIntent" ADD CONSTRAINT "UploadIntent_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "UploadIntent" ADD CONSTRAINT "UploadIntent_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "Message"("id") ON DELETE SET NULL ON UPDATE CASCADE;
