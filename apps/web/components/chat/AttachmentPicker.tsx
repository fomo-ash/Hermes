"use client";

import { useRef } from "react";
import { Paperclip, RotateCcw, X } from "lucide-react";
import { ChatUpload } from "./useChatUploads";
import { formatFileSize, MAX_ATTACHMENTS } from "./chat-media";

interface Props {
  items: ChatUpload[];
  error: string;
  disabled?: boolean;
  onFiles: (files: FileList) => void;
  onRetry: (id: string) => void;
  onRemove: (id: string) => void;
}

export function AttachmentPicker({ items, error, disabled, onFiles, onRetry, onRemove }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        multiple
        className="sr-only"
        aria-label="Choose attachments"
        onChange={(event) => {
          if (event.target.files) onFiles(event.target.files);
          event.target.value = "";
        }}
      />
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={disabled || items.length >= MAX_ATTACHMENTS}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-accent-ink hover:bg-accent-wash disabled:opacity-50"
        >
          <Paperclip className="h-4 w-4" aria-hidden="true" />
          Attach file
        </button>
        <span className="text-xs text-graphite">Images or PDF, up to 10 MB each</span>
      </div>
      {error && <p role="alert" className="text-xs text-negative">{error}</p>}
      {items.length > 0 && <ul className="space-y-1">
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-2 rounded-lg border border-line bg-wash px-3 py-2 text-xs">
            <span className="min-w-0 flex-1 truncate" title={item.file.name}>{item.file.name}</span>
            <span className="shrink-0 text-graphite">{formatFileSize(item.file.size)}</span>
            <span className="shrink-0 text-graphite" aria-live="polite">
              {item.status === "ready" ? "Ready" : item.status === "error" ? "Failed" :
                item.progress === 100 ? "Processing..." : item.progress + "%"}
            </span>
            {item.status === "error" && <span className="sr-only">{item.error}</span>}
            {item.status === "error" && <button
              type="button"
              aria-label={"Retry " + item.file.name}
              title={item.error || "Retry upload"}
              onClick={() => onRetry(item.id)}
              className="text-accent-ink"
            ><RotateCcw className="h-4 w-4" /></button>}
            <button type="button" aria-label={"Remove " + item.file.name}
              onClick={() => onRemove(item.id)} className="text-graphite hover:text-negative">
              <X className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>}
    </div>
  );
}
