type Cell = string | number;

/**
 * For Excel in this region: semicolons, decimal commas, CRLF and a BOM so that
 * oʻ and gʻ survive. Text that Excel would run as a formula gets an apostrophe.
 */
export function toCsv(rows: Cell[][]): string {
  return `\uFEFF${rows.map((row) => row.map(cell).join(";")).join("\r\n")}\r\n`;
}

function cell(value: Cell): string {
  if (typeof value === "number") return String(value).replace(".", ",");
  const safe = /^[\s]*[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[";\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function downloadFile(name: string, href: string) {
  const link = document.createElement("a");
  link.href = href;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
}

export const downloadCsv = (name: string, content: string) => downloadText(name, content, "text/csv;charset=utf-8");

export function downloadText(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  downloadFile(name, url);
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
