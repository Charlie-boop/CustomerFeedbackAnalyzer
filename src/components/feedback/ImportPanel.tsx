import { useRef, useState } from "react";
import { FileUp, Sparkles, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { CsvImportError, parseCsvText, readCsvFile, type ParsedCsv } from "@/lib/csv-import";
import { SAMPLE_FILE_NAME, sampleCsv } from "@/lib/sample-data";

export function ImportPanel({ onParsed }: { onParsed: (csv: ParsedCsv) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      onParsed(await readCsvFile(file));
    } catch (e) {
      setError(e instanceof CsvImportError ? e.message : "This file couldn't be read. Make sure it is a valid CSV file.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <section className="panel p-6 sm:p-8">
      <p className="eyebrow">Step 1 · Import</p>
      <h2 className="mt-1 text-2xl font-semibold">Upload customer reviews</h2>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
        Use a CSV file with one review per row and column names in the first row. Your file is read
        in this browser only — nothing is uploaded to a server.
      </p>

      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFile(e.dataTransfer.files[0]);
        }}
        className={`mt-6 flex cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed px-6 py-10 text-center transition-colors ${
          dragging ? "border-primary bg-accent" : "border-input bg-muted/50 hover:bg-muted"
        }`}
      >
        <FileUp className="size-8 text-primary" aria-hidden />
        <span className="font-medium">{busy ? "Reading file…" : "Drop a CSV file here, or click to choose"}</span>
        <span className="text-xs text-muted-foreground">.csv up to 50 MB</span>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          onChange={(e) => void handleFile(e.target.files?.[0])}
        />
      </label>

      {error && (
        <Alert variant="destructive" className="mt-4">
          <AlertCircle className="size-4" />
          <AlertTitle>Couldn't import this file</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={() => onParsed(parseCsvText(sampleCsv(), SAMPLE_FILE_NAME))}>
          <Sparkles /> Try the sample dataset
        </Button>
        <span className="text-xs text-muted-foreground">Demo reviews of a fictional neighborhood café.</span>
      </div>
    </section>
  );
}

export function HowItWorks() {
  const steps = [
    ["Import", "Upload a CSV of reviews and pick the column that holds the review text."],
    ["Review the dashboard", "See how many reviews are positive, neutral or negative and the average score."],
    ["Explore patterns", "Find frequently discussed topics and the praise or criticism words near them. Click any item to see the matching reviews."],
    ["Save or export", "Save the analysis in this browser, back it up as JSON, export a CSV, or create a printable report."],
  ];
  return (
    <section className="panel p-6">
      <p className="eyebrow">How it works</p>
      <ol className="mt-3 space-y-3">
        {steps.map(([title, body], i) => (
          <li key={title} className="flex gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent font-mono text-xs text-accent-foreground">
              {i + 1}
            </span>
            <div>
              <p className="text-sm font-medium">{title}</p>
              <p className="text-sm text-muted-foreground">{body}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-4 border-t pt-4 text-xs text-muted-foreground">
        Sentiment is estimated with VADER, a rule-based method designed mainly for English text.
        
      </p>
    </section>
  );
}
