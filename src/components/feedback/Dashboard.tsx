import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { Analysis, Sentiment } from "@/lib/analysis/types";
import { SENTIMENTS, SENTIMENT_LABEL, formatScore, percent } from "./sentiment-ui";

const FILL: Record<Sentiment, string> = {
  positive: "var(--positive)",
  neutral: "var(--neutral)",
  negative: "var(--negative)",
};
const SOFT: Record<Sentiment, string> = {
  positive: "bg-positive-soft text-positive-ink",
  neutral: "bg-neutral-soft text-neutral-ink",
  negative: "bg-negative-soft text-negative-ink",
};

interface Props {
  analysis: Analysis;
  onSentiment: (s: Sentiment) => void;
  onTopic: (topic: string) => void;
  onBusinessTopic: (topic: string) => void;
}

function describeAverage(score: number) {
  if (score >= 0.05) return "Overall leaning positive";
  if (score <= -0.05) return "Overall leaning negative";
  return "Overall neutral";
}

export function Dashboard({ analysis, onSentiment, onTopic, onBusinessTopic }: Props) {
  const { summary, patterns } = analysis;
  const data = SENTIMENTS.map((s) => ({ name: SENTIMENT_LABEL[s], key: s, value: summary.counts[s] }));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="panel col-span-2 p-4 lg:col-span-1">
          <p className="eyebrow">Total reviews</p>
          <p className="stat-number mt-2 text-4xl">{summary.total}</p>
        </div>
        {SENTIMENTS.map((s) => (
          <button
            key={s}
            onClick={() => onSentiment(s)}
            className="panel cursor-pointer p-4 text-left transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <p className="eyebrow">{SENTIMENT_LABEL[s]}</p>
            <p className="stat-number mt-2 text-4xl">{percent(summary.counts[s], summary.total)}</p>
            <p className={`mt-2 inline-block rounded px-1.5 py-0.5 text-xs ${SOFT[s]}`}>
              {summary.counts[s]} reviews →
            </p>
          </button>
        ))}
        <div className="panel col-span-2 p-4 lg:col-span-1">
          <p className="eyebrow">Average score</p>
          <p className="stat-number mt-2 font-mono text-4xl">{formatScore(summary.averageCompound)}</p>
          <p className="mt-2 text-xs text-muted-foreground">{describeAverage(summary.averageCompound)}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="panel p-6 lg:col-span-3">
          <h3 className="text-lg font-semibold">Sentiment distribution</h3>
          <div className="mt-4 flex flex-col items-center gap-6 sm:flex-row">
            <div className="h-56 w-56 shrink-0">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={data} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="100%" paddingAngle={2} stroke="none" isAnimationActive={false}>
                    {data.map((d) => (
                      <Cell key={d.key} fill={FILL[d.key]} className="cursor-pointer" onClick={() => onSentiment(d.key)} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number, n: string) => [`${v} reviews`, n]} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="w-full space-y-3">
              {data.map((d) => (
                <li key={d.key}>
                  <div className="flex justify-between text-sm">
                    <span className="flex items-center gap-2">
                      <span className="size-2.5 rounded-full" style={{ background: FILL[d.key] }} />
                      {d.name}
                    </span>
                    <span className="font-mono text-muted-foreground">
                      {d.value} · {percent(d.value, summary.total)}
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full" style={{ width: percent(d.value, summary.total), background: FILL[d.key] }} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="panel p-6 lg:col-span-2">
          <h3 className="text-lg font-semibold">Most discussed business topics</h3>
          <p className="text-xs text-muted-foreground">Reviews mentioning each category; click to inspect them.</p>
          {patterns.businessTopics?.length ? (
            <ul className="mt-3 flex flex-wrap gap-2">
              {patterns.businessTopics.slice(0, 8).map((t) => (
                <li key={t.topic}>
                  <button
                    onClick={() => onBusinessTopic(t.topic)}
                    className="cursor-pointer rounded-full border bg-background px-3 py-1 text-sm transition-colors hover:border-primary hover:bg-accent"
                  >
                    {t.topic} <span className="font-mono text-xs text-muted-foreground">{t.count}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">{patterns.businessTopics ? "No business topics detected." : "Reanalyze this dataset to see business topics."}</p>
          )}
          <h4 className="mt-5 text-sm font-semibold">Other recurring terms</h4>
          {patterns.topics.length ? (
            <ul className="mt-3 flex flex-wrap gap-2">
              {patterns.topics.slice(0, 8).map((t) => (
                <li key={t.term}>
                  <button
                    onClick={() => onTopic(t.term)}
                    className="cursor-pointer rounded-full border bg-background px-3 py-1 text-sm transition-colors hover:border-primary hover:bg-accent"
                  >
                    {t.term} <span className="font-mono text-xs text-muted-foreground">{t.count}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">No recurring topics found.</p>
          )}
        </section>
      </div>

      <section className="rounded-lg border border-dashed p-5 text-sm text-muted-foreground">
        <p className="font-medium text-foreground">How to read this</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Each review gets a score from −1 (very negative) to +1 (very positive).</li>
          <li>Scores of +0.05 or higher count as positive, −0.05 or lower as negative, anything in between as neutral.</li>
          <li>Click a sentiment card or chart slice to see those reviews. Scores are approximate and designed for English text.</li>
        </ul>
      </section>
    </div>
  );
}
