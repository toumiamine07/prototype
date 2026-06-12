// app/(app)/bids/[id]/_components/documentBuckets.ts
//
// Slice 9 / Phase 6 — Bucket display constants for the Documents panel.
// 10 buckets per PRD §17.1, in canonical display order: specs / scope /
// contractual / structural / architectural / civil / mechanical /
// electrical / addenda / other.

import type { BucketType } from "@/lib/api/types";

export const BUCKET_ORDER: BucketType[] = [
  "specifications",
  "scope_of_work",
  "contractual",
  "structural_drawings",
  "architectural_drawings",
  "civil_drawings",
  "mechanical_drawings",
  "electrical_drawings",
  "addenda",
  "other",
];

export const BUCKET_LABELS: Record<BucketType, string> = {
  specifications: "Specifications",
  scope_of_work: "Scope of Work",
  contractual: "Contractual Documents",
  structural_drawings: "Structural Drawings",
  architectural_drawings: "Architectural Drawings",
  civil_drawings: "Civil Drawings",
  mechanical_drawings: "Mechanical Drawings",
  electrical_drawings: "Electrical Drawings",
  addenda: "Addenda",
  other: "Other",
};

/** Compact human size, e.g. "2.4 MB" / "812 KB" / "412 B". */
export function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n < 0) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/** Short label for a MIME type — best-effort. */
export function mimeTypeLabel(mimeType: string | undefined | null): string {
  if (!mimeType) return "Other";
  const m = mimeType.toLowerCase();
  if (m === "application/pdf") return "PDF";
  if (m.startsWith("image/")) return "Image";
  if (m.includes("wordprocessingml") || m === "application/msword") return "DOCX";
  if (m.includes("spreadsheetml") || m === "application/vnd.ms-excel")
    return "XLSX";
  if (m.includes("presentationml") || m === "application/vnd.ms-powerpoint")
    return "PPTX";
  if (m === "application/zip" || m === "application/x-zip-compressed")
    return "ZIP";
  if (m === "application/octet-stream") return "File";
  if (m === "text/plain") return "Text";
  if (m === "text/csv") return "CSV";
  if (m.includes("ifc")) return "IFC";
  return mimeType.split("/")[1]?.toUpperCase() ?? "File";
}
