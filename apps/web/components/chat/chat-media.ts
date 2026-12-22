import { api } from "../../lib/auth";

export interface ChatAttachment {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

export const MAX_ATTACHMENTS = 5;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const ACCEPTED_FILE_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

type ApiResult<T> = { data: T };
type InitiatedUpload = {
  uploadId: string;
  url: string;
  headers: Record<string, string>;
};

const mediaBase = (workspaceSlug: string) =>
  "/api/v1/workspaces/" + encodeURIComponent(workspaceSlug) + "/chat/media";

export function formatFileSize(bytes: number) {
  return bytes < 1024 * 1024
    ? Math.ceil(bytes / 1024) + " KB"
    : (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

export function uploadToSignedUrl(
  url: string,
  headers: Record<string, string>,
  file: File,
  onProgress: (percent: number) => void,
  signal: AbortSignal,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    const abort = () => request.abort();
    if (signal.aborted) {
      reject(new DOMException("Upload cancelled", "AbortError"));
      return;
    }
    request.open("PUT", url);
    for (const [name, value] of Object.entries(headers)) request.setRequestHeader(name, value);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) resolve();
      else reject(new Error("S3 upload failed (" + request.status + ")"));
    };
    request.onerror = () => reject(new Error("Could not reach file storage"));
    request.onabort = () => reject(new DOMException("Upload cancelled", "AbortError"));
    request.onloadend = () => signal.removeEventListener("abort", abort);
    signal.addEventListener("abort", abort, { once: true });
    request.send(file);
  });
}

export async function uploadChatFile(
  workspaceSlug: string,
  conversationId: string,
  file: File,
  onProgress: (percent: number) => void,
  signal: AbortSignal,
): Promise<string> {
  const base = mediaBase(workspaceSlug);
  const initiated = await api.post(base + "/initiate-upload", {
    conversationId,
    fileName: file.name,
    mimeType: file.type,
    sizeBytes: file.size,
  }, { signal }) as ApiResult<InitiatedUpload>;
  await uploadToSignedUrl(initiated.data.url, initiated.data.headers, file, onProgress, signal);
  await api.post(base + "/finalize-upload", { uploadId: initiated.data.uploadId }, { signal });
  return initiated.data.uploadId;
}

export async function getAttachmentUrl(
  workspaceSlug: string,
  attachmentId: string,
  download = false,
): Promise<string> {
  const endpoint = mediaBase(workspaceSlug) + "/" + encodeURIComponent(attachmentId) +
    "/download" + (download ? "?download=1" : "");
  const result = await api.get(endpoint) as ApiResult<{ url: string }>;
  return result.data.url;
}

export function isUploadNotReady(cause: unknown) {
  return typeof cause === "object" && cause !== null &&
    "message" in cause && cause.message === "UPLOAD_NOT_READY";
}
