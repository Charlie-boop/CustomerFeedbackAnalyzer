import Papa from "papaparse";
import { z } from "zod";
import type { Analysis, AssociationStat, ExpressionStat, Sentiment } from "@/lib/analysis/types";

export function downloadFile(content: string, fileName: string, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function fileSlug(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "analysis";
}

/** Prevents spreadsheet apps from treating review text as a formula. */
function safeCell(text: string) {
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
}

export function reviewsToCsv(analysis: Analysis): string {
  return Papa.unparse({
    fields: ["review_id", "original_text", "sentiment", "compound", "positive", "neutral", "negative", "matched_topics", "business_topics"],
    data: analysis.reviews.map((r) => [
      r.id,
      safeCell(r.text),
      r.sentiment,
      r.compound,
      r.pos,
      r.neu,
      r.neg,
      safeCell(r.topics.join("; ")),
      safeCell((r.businessTopics ?? []).join("; ")),
    ]),
  });
}

// ---------- JSON backup ----------

const APP_TAG = "customer-feedback-analyzer";

export function analysisToJson(analysis: Analysis): string {
  return JSON.stringify({ app: APP_TAG, exportedAt: new Date().toISOString(), analysis }, null, 2);
}

const sentimentSchema = z.enum(["positive", "neutral", "negative"]);
const polaritySchema = z.enum(["positive", "negative"]);
const expressionSchema = z.object({ term: z.string(), polarity: polaritySchema, count: z.number() });
const associationSchema = z.object({ topic: z.string(), expression: z.string(), polarity: polaritySchema, count: z.number() });
const analysisSchema = z.object({
  version: z.literal(1),
  id: z.string(),
  name: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  sourceName: z.string(),
  textColumn: z.string(),
  reviews: z.array(
    z.object({
      id: z.number(),
      text: z.string(),
      compound: z.number(),
      pos: z.number(),
      neu: z.number(),
      neg: z.number(),
      sentiment: sentimentSchema,
      topics: z.array(z.string()),
      businessTopics: z.array(z.string()).optional(),
      expressions: z.array(z.string()),
      pairs: z.array(z.string()),
    }),
  ),
  summary: z.object({
    total: z.number(),
    counts: z.object({ positive: z.number(), neutral: z.number(), negative: z.number() }),
    averageCompound: z.number(),
  }),
  patterns: z.object({
    topics: z.array(z.object({ term: z.string(), kind: z.enum(["word", "phrase"]), count: z.number() })),
    businessTopics: z.array(z.object({
      topic: z.string(),
      count: z.number(),
      sentiments: z.object({ positive: z.number(), neutral: z.number(), negative: z.number() }),
    })).optional(),
    positiveExpressions: z.array(expressionSchema),
    negativeExpressions: z.array(expressionSchema),
    praise: z.array(associationSchema),
    criticism: z.array(associationSchema),
  }),
});

export function parseAnalysisJson(text: string): Analysis {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("This file isn't valid JSON.");
  }
  const wrapped = z.object({ app: z.literal(APP_TAG), analysis: z.unknown() }).safeParse(data);
  if (!wrapped.success) throw new Error("This file isn't a Customer Feedback Analyzer backup.");
  const parsed = analysisSchema.safeParse(wrapped.data.analysis);
  if (!parsed.success) throw new Error("This backup is incomplete or damaged and can't be restored.");
  return parsed.data;
}

// ---------- HTML report ----------

export function escapeHtml(value: unknown): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const COLORS: Record<Sentiment, string> = { positive: "#2f8a5b", neutral: "#a08a5c", negative: "#c0412f" };
const LABELS: Record<Sentiment, string> = { positive: "Positive", neutral: "Neutral", negative: "Negative" };
const pct = (n: number, total: number) => (total ? Math.round((n / total) * 1000) / 10 : 0);

function distributionSvg(analysis: Analysis) {
  const { counts, total } = analysis.summary;
  const max = Math.max(1, ...Object.values(counts));
  const rows = (Object.keys(LABELS) as Sentiment[])
    .map((s, i) => {
      const y = i * 44;
      const w = Math.round((counts[s] / max) * 360);
      return `<text x="0" y="${y + 22}" font-size="13" fill="#333">${LABELS[s]}</text>
<rect x="90" y="${y + 6}" width="${w}" height="24" rx="4" fill="${COLORS[s]}"/>
<text x="${96 + w}" y="${y + 23}" font-size="12" fill="#333">${counts[s]} (${pct(counts[s], total)}%)</text>`;
    })
    .join("");
  return `<svg viewBox="0 0 560 132" width="100%" style="max-width:640px" role="img" aria-label="Sentiment distribution">${rows}</svg>`;
}

function topicsSvg(analysis: Analysis) {
  const topics = analysis.patterns.topics.slice(0, 12);
  if (!topics.length) return "<p class=muted>No recurring topics found.</p>";
  const max = Math.max(...topics.map((t) => t.count));
  const rows = topics
    .map((t, i) => {
      const y = i * 26;
      const w = Math.round((t.count / max) * 300);
      return `<text x="170" y="${y + 16}" font-size="12" fill="#333" text-anchor="end">${escapeHtml(t.term)}</text>
<rect x="180" y="${y + 4}" width="${w}" height="16" rx="3" fill="#2d6f78"/>
<text x="${186 + w}" y="${y + 16}" font-size="11" fill="#333">${t.count}</text>`;
    })
    .join("");
  return `<svg viewBox="0 0 560 ${topics.length * 26 + 4}" width="100%" style="max-width:640px" role="img" aria-label="Top topics">${rows}</svg>`;
}

function businessTopicTable(analysis: Analysis) {
  const topics = analysis.patterns.businessTopics;
  if (!topics) return "<p class=muted>Reanalyze this dataset to see grouped business topics.</p>";
  if (!topics.length) return "<p class=muted>No business topics detected.</p>";
  return `<table><thead><tr><th>Business topic</th><th>Reviews</th><th>Positive</th><th>Neutral</th><th>Negative</th></tr></thead><tbody>${topics
    .map((t) => `<tr><td>${escapeHtml(t.topic)}</td><td>${t.count}</td><td>${t.sentiments.positive}</td><td>${t.sentiments.neutral}</td><td>${t.sentiments.negative}</td></tr>`)
    .join("")}</tbody></table>`;
}

function expressionList(items: ExpressionStat[], empty: string) {
  if (!items.length) return `<p class=muted>${empty}</p>`;
  return `<ul class=chips>${items
    .slice(0, 12)
    .map((e) => `<li>${escapeHtml(e.term)} <b>${e.count}</b></li>`)
    .join("")}</ul>`;
}

function associationTable(items: AssociationStat[], empty: string) {
  if (!items.length) return `<p class=muted>${empty}</p>`;
  return `<table><thead><tr><th>Topic</th><th>Nearby word</th><th>Reviews</th></tr></thead><tbody>${items
    .slice(0, 10)
    .map((a) => `<tr><td>${escapeHtml(a.topic)}</td><td>${escapeHtml(a.expression)}</td><td>${a.count}</td></tr>`)
    .join("")}</tbody></table>`;
}

export function buildHtmlReport(analysis: Analysis): string {
  const { summary, patterns } = analysis;
  const generated = new Date().toLocaleString();
  const card = (label: string, value: string, sub = "") =>
    `<div class=card><div class=label>${label}</div><div class=value>${value}</div>${sub ? `<div class=sub>${sub}</div>` : ""}</div>`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(analysis.name)} – Feedback report</title>
<style>
*{box-sizing:border-box}body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#1f2430;max-width:860px;margin:0 auto;padding:32px 24px;line-height:1.45;background:#fff}
h1{font-size:26px;margin:0 0 4px}h2{font-size:17px;margin:28px 0 10px;padding-bottom:6px;border-bottom:1px solid #e3ded3}
.muted{color:#6b6f78;font-size:13px}.cards{display:grid;grid-template-columns:repeat(5,1fr);gap:10px;margin-top:18px}
.card{border:1px solid #e3ded3;border-radius:8px;padding:10px 12px}.label{font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#6b6f78}
.value{font-size:22px;font-weight:600;margin-top:2px}.sub{font-size:12px;color:#6b6f78}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:24px}.chips{list-style:none;padding:0;margin:0;display:flex;flex-wrap:wrap;gap:6px}
.chips li{border:1px solid #e3ded3;border-radius:999px;padding:3px 10px;font-size:13px}.chips b{color:#6b6f78;font-weight:600;margin-left:4px}
table{width:100%;border-collapse:collapse;font-size:13px}th,td{text-align:left;padding:5px 6px;border-bottom:1px solid #eee}th{font-size:11px;text-transform:uppercase;color:#6b6f78}
.note{background:#f7f4ee;border-radius:8px;padding:10px 14px;font-size:12px;color:#555;margin-top:24px}
.print{position:fixed;top:16px;right:16px;background:#2d6f78;color:#fff;border:0;border-radius:6px;padding:8px 14px;font-size:14px;cursor:pointer}
@media (max-width:640px){.cards{grid-template-columns:repeat(2,1fr)}.grid{grid-template-columns:1fr}}
@media print{.print{display:none}body{padding:0}h2{break-after:avoid}section{break-inside:avoid}}
</style></head><body>
<button class="print" onclick="window.print()">Print / Save as PDF</button>
<h1>${escapeHtml(analysis.name)}</h1>
<div class=muted>Customer Feedback Analyzer report · Source: ${escapeHtml(analysis.sourceName)} (column “${escapeHtml(analysis.textColumn)}”) · Generated ${escapeHtml(generated)}</div>
<div class=cards>
${card("Reviews", String(summary.total))}
${card("Positive", `${pct(summary.counts.positive, summary.total)}%`, `${summary.counts.positive} reviews`)}
${card("Neutral", `${pct(summary.counts.neutral, summary.total)}%`, `${summary.counts.neutral} reviews`)}
${card("Negative", `${pct(summary.counts.negative, summary.total)}%`, `${summary.counts.negative} reviews`)}
${card("Avg. score", summary.averageCompound.toFixed(3), "from −1 to +1")}
</div>
<section><h2>Sentiment distribution</h2>${distributionSvg(analysis)}</section>
<section><h2>Business topics</h2><p class=muted>Groups of related terms. Sentiment counts refer to entire reviews, not sentiment toward each topic; categories may overlap.</p>${businessTopicTable(analysis)}</section>
<section><h2>Other frequently discussed terms</h2><p class=muted>Automatically ranked words and phrases mentioned across reviews.</p>${topicsSvg(analysis)}</section>
<section class=grid>
<div><h2>Frequent positive expressions</h2>${expressionList(patterns.positiveExpressions, "None found.")}</div>
<div><h2>Frequent negative expressions</h2>${expressionList(patterns.negativeExpressions, "None found.")}</div>
</section>
<section class=grid>
<div><h2>Praise associations</h2>${associationTable(patterns.praise, "No praise associations found.")}</div>
<div><h2>Criticism associations</h2>${associationTable(patterns.criticism, "No criticism associations found.")}</div>
</section>
<div class=note>Sentiment is estimated with VADER, a rule-based tool designed mainly for English; classifications are approximate (positive ≥ 0.05, negative ≤ −0.05, otherwise neutral). Business topics are approximate keyword matches. Associations are approximate word relationships — sentiment words found within about five words of a topic in the same sentence — not verified topic-specific sentiment.</div>
</body></html>`;
}
