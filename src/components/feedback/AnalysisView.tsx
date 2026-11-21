import { useState } from "react";
import { ArrowLeft, Check, Download, FileJson, FileSpreadsheet, FileText, Printer, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Analysis, ReviewFilter } from "@/lib/analysis/types";
import { EMPTY_FILTER } from "@/lib/analysis/types";
import { analysisToJson, buildHtmlReport, downloadFile, fileSlug, reviewsToCsv } from "@/lib/exporters";
import { Dashboard } from "./Dashboard";
import { PatternsPanel } from "./PatternsPanel";
import { ReviewTable } from "./ReviewTable";

interface Props {
  analysis: Analysis;
  saved: boolean;
  onRename: (name: string) => void;
  onSave: () => Promise<void>;
  onClose: () => void;
}

export function AnalysisView({ analysis, saved, onRename, onSave, onClose }: Props) {
  const [tab, setTab] = useState("dashboard");
  const [filter, setFilter] = useState<ReviewFilter>(EMPTY_FILTER);
  const [saving, setSaving] = useState(false);
  const slug = fileSlug(analysis.name);

  const showReviews = (next: Partial<ReviewFilter>) => {
    // Navigation from Dashboard/Patterns starts with fresh filters.
    // Manual changes inside Reviews still combine filters as before.
    setFilter({ ...EMPTY_FILTER, ...next });
    setTab("reviews");
  };

  const openReport = (print: boolean) => {
    const url = URL.createObjectURL(new Blob([buildHtmlReport(analysis)], { type: "text/html" }));
    const win = window.open(url, "_blank");
    if (!win) {
      toast.error("Your browser blocked the report window. Allow pop-ups or download the HTML report instead.");
      return;
    }
    if (print) win.addEventListener("load", () => win.print());
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 flex-1">
          <Button variant="ghost" size="sm" className="-ml-3" onClick={onClose}>
            <ArrowLeft /> New analysis
          </Button>
          <Input
            value={analysis.name}
            onChange={(e) => onRename(e.target.value)}
            aria-label="Analysis name"
            maxLength={120}
            className="mt-1 h-auto border-transparent bg-transparent px-1 font-display text-2xl font-semibold shadow-none hover:border-input focus-visible:border-input md:text-3xl"
          />
          <p className="px-1 text-xs text-muted-foreground">
            {analysis.summary.total} reviews from {analysis.sourceName} · column “{analysis.textColumn}”
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant={saved ? "outline" : "default"}
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              try {
                await onSave();
              } finally {
                setSaving(false);
              }
            }}
          >
            {saved ? <Check /> : <Save />} {saved ? "Saved on this device" : "Save analysis"}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                <Download /> Export
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuItem onSelect={() => downloadFile(reviewsToCsv(analysis), `${slug}-reviews.csv`, "text/csv;charset=utf-8")}>
                <FileSpreadsheet /> Reviews as CSV
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => downloadFile(buildHtmlReport(analysis), `${slug}-report.html`, "text/html;charset=utf-8")}>
                <FileText /> Summary report (HTML)
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => openReport(true)}>
                <Printer /> Print / Save as PDF
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => downloadFile(analysisToJson(analysis), `${slug}-backup.json`, "application/json")}>
                <FileJson /> JSON backup
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="h-10">
          <TabsTrigger value="dashboard" className="px-4">Dashboard</TabsTrigger>
          <TabsTrigger value="patterns" className="px-4">Patterns</TabsTrigger>
          <TabsTrigger value="reviews" className="px-4">Reviews</TabsTrigger>
        </TabsList>
        <TabsContent value="dashboard" className="mt-6">
          <Dashboard
            analysis={analysis}
            onSentiment={(sentiment) => showReviews({ sentiment })}
            onTopic={(topic) => showReviews({ topic, expression: null })}
            onBusinessTopic={(businessTopic) => showReviews({ businessTopic })}
          />
        </TabsContent>
        <TabsContent value="patterns" className="mt-6">
          <PatternsPanel
            patterns={analysis.patterns}
            total={analysis.summary.total}
            onTopic={(topic) => showReviews({ topic, expression: null })}
            onBusinessTopic={(businessTopic) => showReviews({ businessTopic })}
            onExpression={(expression) => showReviews({ topic: null, expression })}
            onAssociation={(topic, expression) => showReviews({ topic, expression })}
          />
        </TabsContent>
        <TabsContent value="reviews" className="mt-6">
          <ReviewTable reviews={analysis.reviews} patterns={analysis.patterns} filter={filter} onChange={setFilter} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
