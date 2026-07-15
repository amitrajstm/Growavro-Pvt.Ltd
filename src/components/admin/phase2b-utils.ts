export function detailValue(value: unknown): string {
  if (value === undefined || value === null || value === "") return "Not provided";
  return String(value);
}

function safeCsvCell(value: unknown): string {
  const text = value === undefined || value === null ? "" : String(value);
  const escaped = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return JSON.stringify(escaped);
}

export function downloadCsv(filename: string, columns: string[], rows: object[]) {
  const csv = [
    columns.join(","),
    ...rows.map((row) => {
      const record = row as Record<string, unknown>;
      return columns.map((column) => safeCsvCell(record[column])).join(",");
    }),
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
