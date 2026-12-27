export type CsvRow = Readonly<Record<string, string | number | boolean | null>>;

function formatCell(value: CsvRow[string] | undefined): string {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** 見出し行を付けた CSV。列は、どれかの行にある項目を、最初に出た順に並べる。 */
export function formatCsv(rows: readonly CsvRow[]): string {
  const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  return [columns, ...rows.map((row) => columns.map((column) => row[column]))]
    .map((cells) => `${cells.map(formatCell).join(",")}\n`)
    .join("");
}
