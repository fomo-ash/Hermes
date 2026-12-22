// Exposes authenticated chat media upload steps under each workspace's chat API.

import { Router } from "express";
import { asyncHandler } from "../../../common/utils/async-handler";
import { validate } from "../../../middleware/validate.middleware";
import {
  downloadAttachmentRequest,
  finalizeUploadRequest,
  initiateUploadRequest,
} from "./media.controller";
import {
  downloadAttachmentSchema,
  finalizeUploadSchema,
  initiateUploadSchema,
} from "./media.schema";

const router = Router({ mergeParams: true });

router.post("/initiate-upload", validate(initiateUploadSchema), asyncHandler(initiateUploadRequest));
router.post("/finalize-upload", validate(finalizeUploadSchema), asyncHandler(finalizeUploadRequest));
router.get("/:attachmentId/download", validate(downloadAttachmentSchema), asyncHandler(downloadAttachmentRequest));

export default router;
