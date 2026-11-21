import { useMemo, useState } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { extractReviews, suggestTextColumn, type ParsedCsv } from "@/lib/csv-import";
import type { AnalysisProgress } from "@/lib/analysis/analyze";

interface Props {
  csv: ParsedCsv;
  busy: boolean;
  progress?: AnalysisProgress | null;
  onCancel: () => void;
  onAnalyze: (args: { texts: string[]; column: string; name: string }) => void;
}

export function ColumnPicker({ csv, busy, progress, onCancel, onAnalyze }: Props) {
  const [column, setColumn] = useState(() => suggestTextColumn(csv));
  const [name, setName] = useState(() => csv.fileName.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
  const { texts, emptyCount } = useMemo(() => extractReviews(csv.rows, column), [csv, column]);
  const preview = texts.slice(0, 4);

  return (
    <section className="panel p-6 sm:p-8">
      <p className="eyebrow">Step 2 · Choose the review column</p>
      <h2 className="mt-1 text-2xl font-semibold">{csv.fileName}</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {csv.rows.length} rows and {csv.headers.length} columns detected.
      </p>

      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="column">Which column contains the review text?</Label>
          <Select value={String(column)} onValueChange={(v) => setColumn(Number(v))}>
            <SelectTrigger id="column">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {csv.headers.map((h, i) => (
                <SelectItem key={i} value={String(i)}>
                  {h}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="name">Analysis name</Label>
          <Input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
        </div>
      </div>

      <div className="mt-6 rounded-lg border bg-muted/40 p-4">
        <p className="text-sm">
          <span className="stat-number text-lg">{texts.length}</span> reviews will be imported
          {emptyCount > 0 && (
            <span className="text-muted-foreground"> · {emptyCount} empty {emptyCount === 1 ? "row" : "rows"} ignored</span>
          )}
        </p>
        {preview.length > 0 ? (
          <ul className="mt-3 space-y-2">
            {preview.map((t, i) => (
              <li key={i} className="line-clamp-2 border-l-2 border-primary/40 pl-3 text-sm text-muted-foreground">
                {t}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-destructive">This column has no text. Choose a different column.</p>
        )}
      </div>

      {busy && (
        <div role="status" aria-live="polite" className="mt-6 space-y-2 text-sm text-muted-foreground">
          <div>{progress ? `${progress.stage} — ${progress.percent}%` : "Preparing analysis…"}</div>
          <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
            <div className="h-full bg-primary transition-[width] duration-150" style={{ width: `${progress?.percent ?? 0}%` }} />
          </div>
        </div>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        <Button
          disabled={!texts.length || busy}
          onClick={() => onAnalyze({ texts, column: csv.headers[column] ?? `Column ${column + 1}`, name: name.trim() || "Untitled analysis" })}
        >
          {busy && <Loader2 className="animate-spin" />} Analyze {texts.length} reviews
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          <ArrowLeft /> Choose another file
        </Button>
      </div>
    </section>
  );
}
