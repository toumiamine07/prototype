// lib/format/bytes.ts
//
// Slice 8 / Phase 3 — Human-readable byte formatter for RFQ attachment
// metadata. The prototype only renders metadata (no parsing, no
// download) so the formatter is intentionally tiny: 1024-based with
// one decimal place, dropping trailing zeros.
//
// Examples:
//   formatBytes(0)         -> "0 B"
//   formatBytes(900)       -> "900 B"
//   formatBytes(1024)      -> "1 KB"
//   formatBytes(2_400_000) -> "2.3 MB"
//   formatBytes(undefined) -> "—"

export function formatBytes(bytes: number | undefined | null): string {
  if (bytes === undefined || bytes === null || !Number.isFinite(bytes)) {
    return "—";
  }
  if (bytes < 0) return "—";
  if (bytes < 1024) return `${Math.round(bytes)} B`;

  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unit = units[0];
  for (let i = 1; i < units.length; i++) {
    if (value < 1024) break;
    value = value / 1024;
    unit = units[i];
  }

  const rounded = Math.round(value * 10) / 10;
  // Drop ".0" trailing for clean labels like "1 KB" vs "1.0 KB".
  const label = Number.isInteger(rounded)
    ? `${rounded}`
    : rounded.toFixed(1).replace(/\.0$/, "");

  return `${label} ${unit}`;
}
