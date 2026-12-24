// Validates upload requests before the media service creates or finalizes an S3 upload intent.

import { z } from "zod";

const workspaceSlug = z.string().min(1);
const uploadId = z.string().uuid();
const attachmentId = z.string().uuid();

export const initiateUploadSchema = z.object({
  params: z.object({ workspaceSlug }),
  body: z.object({
    conversationId: z.string().uuid(),
    fileName: z.string().min(1).max(255),
    mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "application/pdf"]),
    sizeBytes: z.number().int().min(1).max(10 * 1024 * 1024),
  }),
});

export const finalizeUploadSchema = z.object({
  params: z.object({ workspaceSlug }),
  body: z.object({ uploadId }),
});

export const downloadAttachmentSchema = z.object({
  params: z.object({ workspaceSlug, attachmentId }),
  query: z.object({ download: z.enum(["1"]).optional() }),
});
