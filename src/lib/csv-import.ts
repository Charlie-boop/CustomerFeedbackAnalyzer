import Papa from "papaparse";

export const MAX_FILE_BYTES = 50 * 1024 * 1024;

export interface ParsedCsv {
  fileName: string;
  headers: string[];
  rows: string[][];
}

export class CsvImportError extends Error {}

const FATAL_CODES = new Set(["MissingQuotes", "InvalidQuotes"]);

export function parseCsvText(text: string, fileName: string): ParsedCsv {
  const content = text.replace(/^\uFEFF/, "");
  if (!content.trim()) throw new CsvImportError("This file is empty.");
  if (content.includes("\u0000")) {
    throw new CsvImportError("This file doesn't look like a CSV text file. Export your reviews as .csv and try again.");
  }
  const result = Papa.parse<string[]>(content, { skipEmptyLines: "greedy", dynamicTyping: false });
  const fatal = result.errors.find((e) => FATAL_CODES.has(e.code));
  if (fatal) {
    const row = typeof fatal.row === "number" ? ` near row ${fatal.row + 1}` : "";
    throw new CsvImportError(`The file has unmatched quotation marks${row}, so it can't be read reliably.`);
  }
  const [rawHeader, ...rows] = result.data;
  if (!rawHeader || !rows.length) {
    throw new CsvImportError("No review rows found. The first row should contain column names, followed by one review per row.");
  }
  const width = Math.max(rawHeader.length, ...rows.map((r) => r.length));
  const seen = new Map<string, number>();
  const headers = Array.from({ length: width }, (_, i) => {
    const base = (rawHeader[i] ?? "").trim() || `Column ${i + 1}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return n > 1 ? `${base} (${n})` : base;
  });
  return { fileName, headers, rows };
}

export async function readCsvFile(file: File): Promise<ParsedCsv> {
  if (!/\.(csv|txt)$/i.test(file.name)) {
    throw new CsvImportError("Please choose a .csv file.");
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new CsvImportError("This file is larger than 10 MB. Split it into smaller files and analyze them separately.");
  }
  return parseCsvText(await file.text(), file.name);
}

const TEXT_HINT = /review|comment|feedback|text|body|content|message|opinion|description/i;

/** Picks the most likely review-text column: a matching header name, else the longest text. */
export function suggestTextColumn({ headers, rows }: ParsedCsv): number {
  const sample = rows.slice(0, 200);
  const avgLength = headers.map(
    (_, i) => sample.reduce((sum, r) => sum + (r[i]?.trim().length ?? 0), 0) / (sample.length || 1),
  );
  const named = headers
    .map((h, i) => ({ i, score: TEXT_HINT.test(h) ? (avgLength[i] ?? 0) : -1 }))
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score)[0];
  if (named) return named.i;
  return avgLength.indexOf(Math.max(...avgLength));
}

export function extractReviews(rows: string[][], column: number) {
  const texts: string[] = [];
  let emptyCount = 0;
  for (const row of rows) {
    const value = (row[column] ?? "").trim();
    if (value) texts.push(value);
    else emptyCount += 1;
  }
  return { texts, emptyCount };
}
