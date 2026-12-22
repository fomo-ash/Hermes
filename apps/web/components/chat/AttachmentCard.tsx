"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Download, FileText } from "lucide-react";
import { ChatAttachment, formatFileSize, getAttachmentUrl } from "./chat-media";

interface Props {
  attachment: ChatAttachment;
  workspaceSlug: string;
  isMine: boolean;
}

export function AttachmentCard({ attachment, workspaceSlug, isMine }: Props) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isImage = attachment.mimeType.startsWith("image/");

  useEffect(() => {
    if (!isImage) return;
    let cancelled = false;
    void getAttachmentUrl(workspaceSlug, attachment.id)
      .then((url) => { if (!cancelled) setPreviewUrl(url); })
      .catch(() => { if (!cancelled) setError("Preview unavailable"); });
    return () => { cancelled = true; };
  }, [workspaceSlug, attachment.id, isImage]);

  const download = async () => {
    setBusy(true);
    setError("");
    try {
      const url = await getAttachmentUrl(workspaceSlug, attachment.id, true);
      window.location.assign(url);
    } catch {
      setError("Download unavailable");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={"mt-2 overflow-hidden rounded-lg border " +
      (isMine ? "border-white/30 bg-white/10" : "border-line bg-white")}>
      {isImage && previewUrl && <Image
        unoptimized
        src={previewUrl}
        alt={attachment.fileName}
        width={400}
        height={256}
        className="max-h-64 max-w-full object-contain"
        onError={() => setError("Preview unavailable")}
      />}
      <div className="flex items-center gap-2 p-2">
        <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium" title={attachment.fileName}>{attachment.fileName}</p>
          <p className="text-[11px] opacity-70">{formatFileSize(attachment.sizeBytes)}</p>
        </div>
        <button type="button" onClick={() => void download()} disabled={busy}
          aria-label={"Download " + attachment.fileName}
          className="rounded p-1 hover:bg-black/10 disabled:opacity-50">
          <Download className="h-4 w-4" />
        </button>
      </div>
      {error && <p role="alert" className="px-2 pb-2 text-xs text-negative">{error}</p>}
    </div>
  );
}
