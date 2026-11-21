import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { ImportPanel, HowItWorks } from "@/components/feedback/ImportPanel";
import { ColumnPicker } from "@/components/feedback/ColumnPicker";
import { SavedList } from "@/components/feedback/SavedList";
import { AnalysisView } from "@/components/feedback/AnalysisView";
import { analyzeTexts, type AnalysisProgress } from "@/lib/analysis/analyze";
import type { Analysis } from "@/lib/analysis/types";
import type { ParsedCsv } from "@/lib/csv-import";
import { deleteAnalysis, listAnalyses, saveAnalysis } from "@/lib/storage";
import { parseAnalysisJson } from "@/lib/exporters";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Customer Feedback Analyzer — Review sentiment & topics" },
      {
        name: "description",
        content:
          "Upload customer reviews as CSV and see sentiment, recurring topics, and praise or criticism patterns. Runs entirely in your browser.",
      },
      { property: "og:title", content: "Customer Feedback Analyzer" },
      {
        property: "og:description",
        content: "Find sentiment, recurring topics, and praise or criticism patterns in customer reviews — privately in your browser.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

type View =
  | { kind: "home" }
  | { kind: "columns"; csv: ParsedCsv }
  | { kind: "analysis"; analysis: Analysis; saved: boolean };

function Index() {
  const [view, setView] = useState<View>({ kind: "home" });
  const [saved, setSaved] = useState<Analysis[] | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState<AnalysisProgress | null>(null);

  const refresh = useCallback(async () => {
    try {
      setSaved(await listAnalyses());
      setStorageError(null);
    } catch (e) {
      setStorageError(e instanceof Error ? e.message : "Browser storage is unavailable.");
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [view.kind]);

  const handleAnalyze = async (csv: ParsedCsv, args: { texts: string[]; column: string; name: string }) => {
    setAnalyzing(true);
    setAnalysisProgress(null);
    try {
      const analysis = await analyzeTexts(args.texts, { name: args.name, sourceName: csv.fileName, textColumn: args.column }, setAnalysisProgress);
      setView({ kind: "analysis", analysis, saved: false });
    } catch {
      toast.error("Something went wrong while analyzing these reviews. Please try again.");
    } finally {
      setAnalyzing(false);
      setAnalysisProgress(null);
    }
  };

  const handleRestore = async (file: File) => {
    try {
      const restored = parseAnalysisJson(await file.text());
      const exists = saved?.some((a) => a.id === restored.id);
      const analysis = exists ? { ...restored, id: crypto.randomUUID(), name: `${restored.name} (restored)` } : restored;
      await saveAnalysis(analysis);
      await refresh();
      setView({ kind: "analysis", analysis, saved: true });
      toast.success("Backup restored and saved on this device.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "This backup couldn't be restored.");
    }
  };

  return (
    <div className="min-h-screen">
      <header className="border-b bg-card/60">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <button className="cursor-pointer text-left" onClick={() => setView({ kind: "home" })}>
            <span className="block font-display text-xl font-semibold">Customer Feedback Analyzer</span>
            <span className="block text-xs text-muted-foreground">Sentiment and recurring topics in customer reviews</span>
          </button>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-xs text-accent-foreground">
            <ShieldCheck className="size-3.5" /> Reviews never leave your browser
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {view.kind === "home" && (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <ImportPanel onParsed={(csv) => setView({ kind: "columns", csv })} />
              <SavedList
                items={saved}
                error={storageError}
                onOpen={(analysis) => setView({ kind: "analysis", analysis, saved: true })}
                onDelete={async (a) => {
                  try {
                    await deleteAnalysis(a.id);
                    await refresh();
                    toast.success(`Deleted “${a.name}”.`);
                  } catch {
                    toast.error("Couldn't delete this analysis.");
                  }
                }}
                onRestore={handleRestore}
              />
            </div>
            <HowItWorks />
          </div>
        )}

        {view.kind === "columns" && (
          <div className="mx-auto max-w-3xl">
            <ColumnPicker
              csv={view.csv}
              busy={analyzing}
              progress={analysisProgress}
              onCancel={() => setView({ kind: "home" })}
              onAnalyze={(args) => void handleAnalyze(view.csv, args)}
            />
          </div>
        )}

        {view.kind === "analysis" && (
          <AnalysisView
            analysis={view.analysis}
            saved={view.saved}
            onClose={() => setView({ kind: "home" })}
            onRename={(name) =>
              setView({ kind: "analysis", analysis: { ...view.analysis, name }, saved: false })
            }
            onSave={async () => {
              const analysis = { ...view.analysis, name: view.analysis.name.trim() || "Untitled analysis", updatedAt: new Date().toISOString() };
              try {
                await saveAnalysis(analysis);
                setView({ kind: "analysis", analysis, saved: true });
                await refresh();
                toast.success("Analysis saved in this browser.");
              } catch {
                toast.error("Couldn't save. Your browser storage may be full or disabled.");
              }
            }}
          />
        )}
      </main>
    </div>
  );
}
