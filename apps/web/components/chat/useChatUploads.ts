"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ACCEPTED_FILE_TYPES,
  MAX_ATTACHMENTS,
  MAX_FILE_BYTES,
  uploadChatFile,
} from "./chat-media";

export interface ChatUpload {
  id: string;
  file: File;
  status: "uploading" | "ready" | "error";
  progress: number;
  uploadId?: string;
  error?: string;
}

function errorText(cause: unknown) {
  if (typeof cause === "object" && cause !== null && "message" in cause &&
    typeof cause.message === "string") return cause.message;
  return "Upload failed";
}

export function useChatUploads(workspaceSlug: string, conversationId: string | null) {
  const [items, setItems] = useState<ChatUpload[]>([]);
  const [error, setError] = useState("");
  const controllers = useRef(new Map<string, AbortController>());
  const currentConversation = useRef(conversationId);
  currentConversation.current = conversationId;

  const clear = useCallback(() => {
    for (const controller of controllers.current.values()) controller.abort();
    controllers.current.clear();
    setItems([]);
    setError("");
  }, []);

  useEffect(() => {
    const activeControllers = controllers.current;
    clear();
    return () => {
      for (const controller of activeControllers.values()) controller.abort();
      activeControllers.clear();
    };
  }, [conversationId, clear]);

  const upload = useCallback(async (item: ChatUpload) => {
    if (!conversationId) return;
    const controller = new AbortController();
    controllers.current.set(item.id, controller);
    setItems((previous) => previous.map((current) =>
      current.id === item.id ? { ...current, status: "uploading", progress: 0, error: undefined } : current
    ));
    try {
      const uploadId = await uploadChatFile(workspaceSlug, conversationId, item.file, (progress) => {
        if (currentConversation.current === conversationId) {
          setItems((previous) => previous.map((current) =>
            current.id === item.id ? { ...current, progress } : current
          ));
        }
      }, controller.signal);
      if (currentConversation.current === conversationId && !controller.signal.aborted) {
        setItems((previous) => previous.map((current) =>
          current.id === item.id ? { ...current, status: "ready", progress: 100, uploadId } : current
        ));
      }
    } catch (cause) {
      if (currentConversation.current === conversationId && !controller.signal.aborted) {
        setItems((previous) => previous.map((current) =>
          current.id === item.id ? { ...current, status: "error", error: errorText(cause) } : current
        ));
      }
    } finally {
      if (controllers.current.get(item.id) === controller) controllers.current.delete(item.id);
    }
  }, [workspaceSlug, conversationId]);

  const addFiles = (files: FileList | File[]) => {
    if (!conversationId) return;
    const incoming = Array.from(files);
    if (items.length + incoming.length > MAX_ATTACHMENTS) {
      setError("You can attach up to " + MAX_ATTACHMENTS + " files per message.");
      return;
    }
    for (const file of incoming) {
      if (!ACCEPTED_FILE_TYPES.includes(file.type)) {
        setError("Only JPEG, PNG, WebP, and PDF files are supported.");
        return;
      }
      if (file.size < 1 || file.size > MAX_FILE_BYTES) {
        setError("Each file must be between 1 byte and 10 MB.");
        return;
      }
    }
    setError("");
    const added = incoming.map((file): ChatUpload => ({
      id: crypto.randomUUID(), file, status: "uploading", progress: 0,
    }));
    setItems((previous) => [...previous, ...added]);
    for (const item of added) void upload(item);
  };

  const remove = (id: string) => {
    controllers.current.get(id)?.abort();
    controllers.current.delete(id);
    setItems((previous) => previous.filter((item) => item.id !== id));
    setError("");
  };

  const retry = (id: string) => {
    const item = items.find((candidate) => candidate.id === id);
    if (item) void upload(item);
  };

  const markReadyAsExpired = () => {
    setItems((previous) => previous.map((item) => item.status === "ready"
      ? { ...item, status: "error", error: "Upload expired. Retry this file." }
      : item));
  };

  const readyUploadIds = items.flatMap((item) =>
    item.status === "ready" && item.uploadId ? [item.uploadId] : []
  );
  const allReady = items.every((item) => item.status === "ready");
  return { items, error, addFiles, remove, retry, clear, markReadyAsExpired, readyUploadIds, allReady };
}
