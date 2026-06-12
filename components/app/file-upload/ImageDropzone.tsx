// components/app/file-upload/ImageDropzone.tsx
//
// Reusable image dropzone used by the org-logo step (Phase 4c) and the
// step-1 profile-picture field (4a retrofit). Mock-only: the prototype
// holds the picked file as a data URL on the in-memory record. The real
// build will replace this with an S3 upload — flagged on consumers.
//
// Slice 6 / Phase 5 — captureError integration
//   File-validation failures (too-large, wrong-MIME) call
//   `captureError(...)` ALONGSIDE the existing inline error UI so the
//   error log at `/settings/errors` (Internal Myte Admin only) reflects
//   support-relevant validation events. The inline error UI is NOT
//   changed; `captureError` is an additional side effect.
//
//   Severity choices:
//     - file-too-large + wrong-MIME → 'warning' (user-recoverable;
//       retry with a smaller / correctly-typed file).
//     - FileReader API failure → 'error' (genuine read failure; the
//       user can retry but the underlying cause is not user input).
//
//   `actorUserId` is resolved via `useSession().currentUser?.id` inside
//   the component (rather than a prop) — keeps the prop surface small
//   and matches "captureError should know who triggered it" semantics.
//   Module is `'use client'` and `useSession()` is already client-only,
//   so this is safe across all current consumers (org-logo step,
//   onboarding profile pic, staff profile pic).
//
//   Single file touched; multi-surface effect across Slices 1
//   (org-logo upload), 3 (staff profile pic), 4 (onboarding profile
//   pic). All three governance walkthroughs benefit from the same
//   captured error stream.
//
// API (props)
//   value          — current data URL (or any string the consumer wants to
//                    display). null = empty state.
//   onChange       — called with the new data URL on accept, or null on remove.
//   label          — short copy shown above the dropzone (e.g. "Organization
//                    logo"). Caller-owned because surrounding form layout
//                    usually wants control of the heading style.
//   helperText     — small line under the dropzone (file types, size cap,
//                    usage hint). Optional.
//   maxBytes       — soft size cap. Defaults to 5_000_000 (5 MB).
//   accept         — accepted MIME types. Defaults to PNG/JPG/SVG.
//   shape          — 'square' (logo) or 'circle' (profile photo). Drives
//                    the preview thumbnail crop only; the dropzone itself
//                    is always a rectangle.
//   aspectHint     — optional one-liner shown above the dropzone if the
//                    image has a recommended aspect ratio.
//   id             — input id for label/aria pairing. Optional.
//   disabled       — turn off interaction entirely.
//
// Behavior
//   - Click anywhere on the dropzone (or press Enter / Space when focused)
//     to open the OS file picker.
//   - Drag-and-drop a file onto the dropzone to upload.
//   - Invalid MIME → inline error "Please upload a PNG, JPG, or SVG."
//   - Over maxBytes → inline error "File must be under N MB."
//   - On accept: FileReader.readAsDataURL → onChange(dataUrl).
//   - When a value is set: shows a preview thumbnail + Replace / Remove
//     buttons. Replace opens the picker again; Remove calls onChange(null).
//
// Accessibility
//   - The dropzone is a `<button>` so it gets keyboard + focus for free.
//   - File input is offscreen but reachable via Replace.
//   - Errors use FieldError (role="alert").

"use client";

import {
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from "react";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/app/(app)/onboarding/_components/FieldError";
import { cn } from "@/lib/utils";
import { useSession } from "@/components/app/session/SessionProvider";
import { captureError } from "@/lib/errors/capture";

export type ImageDropzoneShape = "square" | "circle";

export const DEFAULT_IMAGE_ACCEPT: readonly string[] = [
  "image/png",
  "image/jpeg",
  "image/svg+xml",
];

export const DEFAULT_IMAGE_MAX_BYTES = 5_000_000;

interface ImageDropzoneProps {
  value: string | null | undefined;
  onChange: (dataUrl: string | null) => void;
  label?: string;
  helperText?: string;
  aspectHint?: string;
  maxBytes?: number;
  accept?: readonly string[];
  shape?: ImageDropzoneShape;
  id?: string;
  disabled?: boolean;
  /** Override the alt text shown on the preview thumbnail. */
  previewAlt?: string;
  className?: string;
}

export function ImageDropzone({
  value,
  onChange,
  label,
  helperText,
  aspectHint,
  maxBytes = DEFAULT_IMAGE_MAX_BYTES,
  accept = DEFAULT_IMAGE_ACCEPT,
  shape = "square",
  id,
  disabled = false,
  previewAlt = "Uploaded image preview",
  className,
}: ImageDropzoneProps) {
  const reactId = useId();
  const inputId = id ?? `image-dropzone-${reactId}`;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isReading, setIsReading] = useState(false);

  // Slice 6 / Phase 5: resolve the current actor so captureError(...) can
  // attribute file-validation failures to whoever triggered the upload.
  // `currentUser` may be null in pre-session contexts (e.g. landing) —
  // captureError handles a null actorUserId gracefully (stored as null).
  const { currentUser } = useSession();

  const acceptAttr = useMemo(() => accept.join(","), [accept]);
  const friendlyFormats = useMemo(() => formatList(accept), [accept]);
  const maxMb = useMemo(
    () => Math.round((maxBytes / 1_000_000) * 10) / 10,
    [maxBytes],
  );

  const openPicker = useCallback(() => {
    if (disabled) return;
    inputRef.current?.click();
  }, [disabled]);

  const handleFile = useCallback(
    (file: File | undefined) => {
      if (!file) return;
      // MIME validation. Some SVG drag/drops can arrive with empty type;
      // fall back to extension check to be tolerant.
      const isAcceptedMime =
        accept.includes(file.type) ||
        (file.type === "" && /\.svg$/i.test(file.name));
      if (!isAcceptedMime) {
        setError(`Please upload a ${friendlyFormats}.`);
        // Slice 6 / Phase 5: log the wrong-MIME validation failure to the
        // error store. Severity = 'warning' because the user can retry
        // with a correctly-typed file (user-recoverable).
        captureError({
          message: `Unsupported file type: ${file.type || "unknown"} (file: ${file.name})`,
          source: "ImageDropzone",
          severity: "warning",
          metadata: {
            fileName: file.name,
            fileMimeType: file.type || null,
            acceptedMimeTypes: [...accept],
            shape,
          },
          actorUserId: currentUser?.id ?? null,
        });
        return;
      }
      if (file.size > maxBytes) {
        setError(`File must be under ${maxMb} MB.`);
        // Slice 6 / Phase 5: log the file-too-large validation failure to
        // the error store. Severity = 'warning' because the user can
        // retry with a smaller file (user-recoverable).
        captureError({
          message: `File too large: ${file.name} (${file.size} bytes; max ${maxBytes} bytes)`,
          source: "ImageDropzone",
          severity: "warning",
          metadata: {
            fileName: file.name,
            fileSize: file.size,
            fileMimeType: file.type || null,
            maxBytes,
            shape,
          },
          actorUserId: currentUser?.id ?? null,
        });
        return;
      }
      setError(null);
      setIsReading(true);
      const reader = new FileReader();
      reader.onload = () => {
        setIsReading(false);
        const result = reader.result;
        if (typeof result === "string") {
          onChange(result);
        } else {
          setError("Could not read this file. Try a different one.");
          // Slice 6 / Phase 5: log the FileReader unexpected-result branch.
          // Severity = 'error' (not 'warning') because this is a real API
          // failure rather than a user-recoverable validation miss.
          captureError({
            message: `FileReader returned non-string result for ${file.name}`,
            source: "ImageDropzone",
            severity: "error",
            metadata: {
              fileName: file.name,
              fileSize: file.size,
              fileMimeType: file.type || null,
              shape,
              resultType: typeof result,
            },
            actorUserId: currentUser?.id ?? null,
          });
        }
      };
      reader.onerror = () => {
        setIsReading(false);
        setError("Could not read this file. Try a different one.");
        // Slice 6 / Phase 5: log the FileReader.onerror branch.
        // Severity = 'error' for the same reason as the unexpected-result
        // branch above.
        captureError({
          message: `FileReader failed to read ${file.name}`,
          source: "ImageDropzone",
          severity: "error",
          metadata: {
            fileName: file.name,
            fileSize: file.size,
            fileMimeType: file.type || null,
            shape,
            readerError: reader.error?.name ?? null,
          },
          actorUserId: currentUser?.id ?? null,
        });
      };
      reader.readAsDataURL(file);
    },
    [accept, friendlyFormats, maxBytes, maxMb, onChange, shape, currentUser?.id],
  );

  function onInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    handleFile(file);
    // Reset the input so picking the same file again still fires onChange.
    e.target.value = "";
  }

  function onDrop(e: DragEvent<HTMLButtonElement>) {
    e.preventDefault();
    setIsDragOver(false);
    if (disabled) return;
    const file = e.dataTransfer.files?.[0];
    handleFile(file);
  }

  function onDragOver(e: DragEvent<HTMLButtonElement>) {
    e.preventDefault();
    if (disabled) return;
    if (!isDragOver) setIsDragOver(true);
  }

  function onDragLeave(e: DragEvent<HTMLButtonElement>) {
    e.preventDefault();
    setIsDragOver(false);
  }

  function handleRemove() {
    if (disabled) return;
    setError(null);
    onChange(null);
  }

  const hasValue = !!value;
  const previewShapeClass =
    shape === "circle" ? "rounded-full" : "rounded-md";

  return (
    <div className={cn("space-y-2", className)}>
      {label ? (
        <label
          htmlFor={inputId}
          className="block text-sm font-medium leading-none"
        >
          {label}
        </label>
      ) : null}

      {aspectHint ? (
        <p className="text-xs text-muted-foreground">{aspectHint}</p>
      ) : null}

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={acceptAttr}
        className="sr-only"
        onChange={onInputChange}
        disabled={disabled}
        aria-describedby={error ? `${inputId}-error` : undefined}
      />

      {hasValue ? (
        <div className="flex items-center gap-4 rounded-lg border bg-card p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={value as string}
            alt={previewAlt}
            className={cn(
              "size-16 object-cover ring-1 ring-border",
              previewShapeClass,
            )}
          />
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <p className="flex-1 text-xs text-muted-foreground">
              Looks good. Replace or remove if you want to change it.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={openPicker}
              disabled={disabled || isReading}
            >
              Replace
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleRemove}
              disabled={disabled || isReading}
            >
              Remove
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={openPicker}
          onDrop={onDrop}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          disabled={disabled}
          aria-describedby={error ? `${inputId}-error` : undefined}
          className={cn(
            "flex w-full flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed bg-muted/20 px-4 py-8 text-center text-sm transition-colors",
            "hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
            "disabled:cursor-not-allowed disabled:opacity-60",
            isDragOver
              ? "border-primary bg-primary/5 text-foreground"
              : "border-border text-muted-foreground",
          )}
        >
          <span className="font-medium text-foreground">
            {isReading ? "Reading file..." : "Click or drag an image here"}
          </span>
          <span className="text-xs text-muted-foreground">
            {friendlyFormats} · up to {maxMb} MB
          </span>
        </button>
      )}

      {helperText && !error ? (
        <p className="text-xs text-muted-foreground">{helperText}</p>
      ) : null}

      <FieldError id={`${inputId}-error`} message={error} />
    </div>
  );
}

// ---------- helpers ------------------------------------------------------

function formatList(mimeTypes: readonly string[]): string {
  const labels = mimeTypes
    .map((m) => MIME_LABELS[m])
    .filter((s): s is string => !!s);
  if (labels.length === 0) return "supported image";
  if (labels.length === 1) return labels[0];
  if (labels.length === 2) return `${labels[0]} or ${labels[1]}`;
  return `${labels.slice(0, -1).join(", ")}, or ${labels[labels.length - 1]}`;
}

const MIME_LABELS: Record<string, string> = {
  "image/png": "PNG",
  "image/jpeg": "JPG",
  "image/svg+xml": "SVG",
  "image/webp": "WebP",
  "image/gif": "GIF",
};
