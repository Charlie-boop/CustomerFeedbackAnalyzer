import type { BusinessTopicStat } from "@/lib/analysis/business-topics";

interface Props {
  topics: BusinessTopicStat[] | undefined;
  total: number;
  onPick: (topic: string) => void;
}

export function BusinessTopicsPanel({ topics, total, onPick }: Props) {
  return (
    <section className="panel p-5">
      <h3 className="text-lg font-semibold">Business topics</h3>
      <p className="text-xs text-muted-foreground">
        Related words are grouped into practical categories. Counts represent reviews mentioning a category, not word occurrences.
      </p>
      {!topics ? (
        <p className="mt-4 text-sm text-muted-foreground">Reanalyze this dataset to generate business topics.</p>
      ) : topics.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">No matching business topics were detected.</p>
      ) : (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {topics.map(({ topic, count, sentiments }) => {
            const shares = {
              positive: count ? (sentiments.positive / count) * 100 : 0,
              neutral: count ? (sentiments.neutral / count) * 100 : 0,
              negative: count ? (sentiments.negative / count) * 100 : 0,
            };
            return (
              <button
                key={topic}
                onClick={() => onPick(topic)}
                className="cursor-pointer rounded-lg border p-3 text-left transition-colors hover:border-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={`Show ${count} reviews mentioning ${topic}`}
              >
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-medium">{topic}</span>
                  <span className="shrink-0 font-mono text-xs text-muted-foreground">{count.toLocaleString()} / {total.toLocaleString()}</span>
                </div>
                <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-muted" role="img" aria-label={`Positive ${sentiments.positive}, neutral ${sentiments.neutral}, negative ${sentiments.negative}`}>
                  <span className="bg-positive" style={{ width: `${shares.positive}%` }} />
                  <span className="bg-neutral" style={{ width: `${shares.neutral}%` }} />
                  <span className="bg-negative" style={{ width: `${shares.negative}%` }} />
                </div>
                <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span>Positive {sentiments.positive.toLocaleString()}</span>
                  <span>Neutral {sentiments.neutral.toLocaleString()}</span>
                  <span>Negative {sentiments.negative.toLocaleString()}</span>
                </div>
              </button>
            );
          })}
        </div>
      )}
      <p className="mt-3 text-xs text-muted-foreground">
        Sentiment describes the entire review, not necessarily its opinion about this topic. Categories are approximate keyword matches and can overlap.
      </p>
    </section>
  );
}
