// Authorizes direct chat uploads and verifies S3 objects before marking them ready for a message.

import { randomUUID } from "crypto";
import prisma from "../../../lib/prisma";
import { AppError } from "../../../common/errors/app-error";
import { getWorkspaceWithMembership } from "../../workspace/workspace.service";
import { getS3Storage } from "../../../infrastructure/storage/s3.client";
import {
  copyObjectIfMatch,
  createDownloadUrl,
  createUploadUrl,
  DOWNLOAD_URL_LIFETIME_SECONDS,
  deleteObject,
  headObject,
  readObjectPrefix,
} from "../../../infrastructure/storage/object-storage";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const INTENT_LIFETIME_MS = 15 * 60 * 1000;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

type InitiateUploadInput = {
  workspaceSlug: string;
  conversationId: string;
  ownerId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
};

async function requireConversationMember(
  workspaceSlug: string,
  conversationId: string,
  userId: string,
) {
  const { workspace } = await getWorkspaceWithMembership(workspaceSlug, userId);
  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, workspaceId: workspace.id },
    select: {
      id: true,
      members: {
        where: { userId, leftAt: null },
        select: { id: true },
        take: 1,
      },
    },
  });
  if (!conversation) throw new AppError(404, "CONVERSATION_NOT_FOUND");
  if (conversation.members.length === 0) {
    throw new AppError(403, "NOT_CONVERSATION_MEMBER");
  }
}

function detectMimeType(bytes: Uint8Array): string | undefined {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 8 &&
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every(
      (value, index) => bytes[index] === value,
    )
  ) {
    return "image/png";
  }
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  ) {
    return "image/webp";
  }
  if (bytes.length >= 5 && String.fromCharCode(...bytes.slice(0, 5)) === "%PDF-") {
    return "application/pdf";
  }
  return undefined;
}

function isS3Status(error: unknown, status: number): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "$metadata" in error &&
    (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode === status
  );
}

export async function initiateUpload(input: InitiateUploadInput) {
  const fileName = input.fileName.trim();
  if (!fileName || fileName.length > 255 || /[\\/\x00-\x1f\x7f]/.test(fileName)) {
    throw new AppError(400, "INVALID_FILE_NAME");
  }
  if (!ALLOWED_MIME_TYPES.has(input.mimeType)) {
    throw new AppError(400, "UNSUPPORTED_FILE_TYPE");
  }
  if (!Number.isInteger(input.sizeBytes) || input.sizeBytes < 1 || input.sizeBytes > MAX_UPLOAD_BYTES) {
    throw new AppError(400, "INVALID_FILE_SIZE");
  }

  await requireConversationMember(input.workspaceSlug, input.conversationId, input.ownerId);
  const { bucket, region } = getS3Storage();
  const uploadId = randomUUID();
  const temporaryKey = `pending/${uploadId}`;
  const finalKey = `objects/${randomUUID()}`;
  const expiresAt = new Date(Date.now() + INTENT_LIFETIME_MS);
  const signedUpload = await createUploadUrl(temporaryKey, input.mimeType);

  await prisma.uploadIntent.create({
    data: {
      id: uploadId,
      conversationId: input.conversationId,
      ownerId: input.ownerId,
      bucket,
      region,
      temporaryKey,
      finalKey,
      fileName,
      declaredMimeType: input.mimeType,
      declaredSizeBytes: input.sizeBytes,
      expiresAt,
    },
  });

  return { uploadId, ...signedUpload, expiresAt };
}

export async function finalizeUpload(input: {
  workspaceSlug: string;
  ownerId: string;
  uploadId: string;
}) {
  const intent = await prisma.uploadIntent.findUnique({ where: { id: input.uploadId } });
  if (!intent || intent.ownerId !== input.ownerId) {
    throw new AppError(404, "UPLOAD_NOT_FOUND");
  }
  await requireConversationMember(input.workspaceSlug, intent.conversationId, input.ownerId);

  if (intent.status === "READY" || intent.status === "ATTACHED") {
    return {
      uploadId: intent.id,
      status: intent.status,
      mimeType: intent.verifiedMimeType,
      sizeBytes: intent.actualSizeBytes,
    };
  }
  if (intent.status !== "PENDING") {
    throw new AppError(409, "UPLOAD_NOT_PENDING");
  }
  if (intent.expiresAt <= new Date()) {
    await prisma.uploadIntent.updateMany({
      where: { id: intent.id, status: "PENDING" },
      data: { status: "EXPIRED" },
    });
    throw new AppError(410, "UPLOAD_EXPIRED");
  }

  let object;
  try {
    object = await headObject(intent.temporaryKey);
  } catch (error) {
    if (isS3Status(error, 404)) throw new AppError(409, "UPLOAD_INCOMPLETE");
    throw error;
  }

  const reject = async (code: string): Promise<never> => {
    await prisma.uploadIntent.updateMany({
      where: { id: intent.id, status: "PENDING" },
      data: { status: "REJECTED" },
    });
    await deleteObject(intent.temporaryKey).catch(() => undefined);
    throw new AppError(422, code);
  };

  if (
    object.sizeBytes < 1 ||
    object.sizeBytes > MAX_UPLOAD_BYTES ||
    object.sizeBytes !== intent.declaredSizeBytes ||
    object.contentType?.toLowerCase() !== intent.declaredMimeType
  ) {
    return reject("UPLOAD_METADATA_MISMATCH");
  }

  let prefix: Uint8Array;
  try {
    prefix = await readObjectPrefix(
      intent.temporaryKey,
      object.etag,
      Math.min(object.sizeBytes, 12),
    );
  } catch (error) {
    if (isS3Status(error, 412)) throw new AppError(409, "UPLOAD_CHANGED");
    throw error;
  }
  const verifiedMimeType = detectMimeType(prefix);
  if (verifiedMimeType !== intent.declaredMimeType) {
    return reject("UPLOAD_FILE_SIGNATURE_MISMATCH");
  }

  try {
    await copyObjectIfMatch(intent.temporaryKey, intent.finalKey, object.etag);
  } catch (error) {
    if (isS3Status(error, 412)) throw new AppError(409, "UPLOAD_CHANGED");
    throw error;
  }
  const updated = await prisma.uploadIntent.updateMany({
    where: { id: intent.id, status: "PENDING" },
    data: {
      status: "READY",
      verifiedMimeType,
      actualSizeBytes: object.sizeBytes,
    },
  });
  if (updated.count === 0) {
    throw new AppError(409, "UPLOAD_NOT_PENDING");
  }
  await deleteObject(intent.temporaryKey).catch(() => undefined);

  return {
    uploadId: intent.id,
    status: "READY" as const,
    mimeType: verifiedMimeType,
    sizeBytes: object.sizeBytes,
  };
}


export async function getAttachmentDownload(input: {
  workspaceSlug: string;
  userId: string;
  attachmentId: string;
  download: boolean;
}) {
  const { workspace } = await getWorkspaceWithMembership(input.workspaceSlug, input.userId);
  const attachment = await prisma.messageAttachment.findFirst({
    where: {
      id: input.attachmentId,
      message: {
        deletedAt: null,
        conversation: {
          workspaceId: workspace.id,
          members: { some: { userId: input.userId, leftAt: null } },
        },
      },
    },
    select: {
      storageKey: true,
      storageProvider: true,
      bucket: true,
      region: true,
      fileName: true,
      mimeType: true,
      sizeBytes: true,
    },
  });
  if (!attachment) throw new AppError(404, "ATTACHMENT_NOT_FOUND");

  const configured = getS3Storage();
  if (
    attachment.storageProvider !== "S3" ||
    attachment.bucket !== configured.bucket ||
    attachment.region !== configured.region
  ) {
    throw new AppError(409, "ATTACHMENT_STORAGE_UNAVAILABLE");
  }

  const disposition =
    !input.download && attachment.mimeType.startsWith("image/") ? "inline" : "attachment";
  const url = await createDownloadUrl(
    attachment.storageKey,
    attachment.fileName,
    attachment.mimeType,
    disposition,
  );
  return {
    url,
    expiresInSeconds: DOWNLOAD_URL_LIFETIME_SECONDS,
    fileName: attachment.fileName,
    mimeType: attachment.mimeType,
    sizeBytes: attachment.sizeBytes,
  };
}
