// Connects authenticated media API requests to upload intent creation and finalization.

import { Response } from "express";
import { AuthRequest } from "../../../middleware/auth.middleware";
import { successResponse } from "../../../common/responses/api-response";
import { finalizeUpload, getAttachmentDownload, initiateUpload } from "./media.service";

export async function initiateUploadRequest(req: AuthRequest, res: Response) {
  const result = await initiateUpload({
    workspaceSlug: req.params.workspaceSlug as string,
    ownerId: req.user!.id,
    conversationId: req.body.conversationId,
    fileName: req.body.fileName,
    mimeType: req.body.mimeType,
    sizeBytes: req.body.sizeBytes,
  });
  return res.status(201).json(successResponse(result));
}

export async function finalizeUploadRequest(req: AuthRequest, res: Response) {
  const result = await finalizeUpload({
    workspaceSlug: req.params.workspaceSlug as string,
    ownerId: req.user!.id,
    uploadId: req.body.uploadId,
  });
  return res.status(200).json(successResponse(result));
}


export async function downloadAttachmentRequest(req: AuthRequest, res: Response) {
  const result = await getAttachmentDownload({
    workspaceSlug: req.params.workspaceSlug as string,
    userId: req.user!.id,
    attachmentId: req.params.attachmentId as string,
    download: req.query.download === "1",
  });
  res.setHeader("Cache-Control", "no-store");
  return res.status(200).json(successResponse(result));
}
