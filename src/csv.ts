import type { SessionRow } from "./api";

const COLUMNS = ["started", "last_active", "project", "title", "provider", "model", "requests", "tokens", "cost", "tags"] as const;

/** Titles and project names are untrusted: quoted, and never allowed to start a spreadsheet formula. */
function cell(value: string | number) {
  const text = typeof value === "number" ? String(value) : value.replace(/^[=+\-@\t\r]/, "'$&");
  return `"${text.replace(/"/g, '""')}"`;
}

export function sessionsCsv(rows: SessionRow[]) {
  const lines = rows.map((r) =>
    COLUMNS.map((c) => cell(c === "tags" ? r.marks.tags.join("; ") : c === "cost" ? Number(r.cost.toFixed(4)) : r[c])).join(","),
  );
  return [COLUMNS.join(","), ...lines].join("\r\n");
}

/** BOM so Excel reads it as UTF-8. */
export function download(name: string, csv: string) {
  const url = URL.createObjectURL(new Blob(["﻿", csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
