import { Info } from "lucide-react";
import { BusinessTopicsPanel } from "./BusinessTopicsPanel";
import type { AssociationStat, ExpressionStat, Patterns, TopicStat } from "@/lib/analysis/types";

interface Props {
  patterns: Patterns;
  total: number;
  onTopic: (topic: string) => void;
  onBusinessTopic: (topic: string) => void;
  onExpression: (expression: string) => void;
  onAssociation: (topic: string, expression: string) => void;
}

type Tone = "primary" | "positive" | "negative";
const BAR: Record<Tone, string> = { primary: "bg-primary/70", positive: "bg-positive", negative: "bg-negative" };

function RankedList<T>({
  title,
  hint,
  items,
  label,
  count,
  tone,
  onPick,
  empty,
}: {
  title: string;
  hint: string;
  items: T[];
  label: (item: T) => React.ReactNode;
  count: (item: T) => number;
  tone: Tone;
  onPick: (item: T) => void;
  empty: string;
}) {
  const max = Math.max(1, ...items.map(count));
  return (
    <section className="panel p-5">
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="text-xs text-muted-foreground">{hint}</p>
      {items.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="mt-3 space-y-0.5">
          {items.map((item, i) => (
            <li key={i}>
              <button
                onClick={() => onPick(item)}
                className="group grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_5rem_2rem] items-center gap-3 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="truncate">{label(item)}</span>
                <span className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <span className={`block h-full rounded-full ${BAR[tone]}`} style={{ width: `${(count(item) / max) * 100}%` }} />
                </span>
                <span className="text-right font-mono text-xs text-muted-foreground">{count(item)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const pairLabel = (a: AssociationStat) => (
  <>
    <span className="font-medium">{a.topic}</span>
    <span className="text-muted-foreground"> ↔ </span>
    {a.expression}
  </>
);

export function PatternsPanel({ patterns, total, onTopic, onBusinessTopic, onExpression, onAssociation }: Props) {
  const words = patterns.topics.filter((t) => t.kind === "word");
  const phrases = patterns.topics.filter((t) => t.kind === "phrase");
  const topicCount = (t: TopicStat) => t.count;
  const exprCount = (e: ExpressionStat) => e.count;

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        Numbers show how many of the {total} reviews mention each item. Click any row to filter the review table.
      </p>
      <BusinessTopicsPanel topics={patterns.businessTopics} total={total} onPick={onBusinessTopic} />
      <div className="grid gap-6 md:grid-cols-2">
        <RankedList title="Other frequently discussed terms" hint="Single words, excluding common and generic words." items={words} label={(t) => t.term} count={topicCount} tone="primary" onPick={(t) => onTopic(t.term)} empty="No terms appear in two or more reviews." />
        <RankedList title="Other frequently discussed phrases" hint="Two-word phrases that appear in two or more reviews." items={phrases} label={(t) => t.term} count={topicCount} tone="primary" onPick={(t) => onTopic(t.term)} empty="No repeated two-word phrases found." />
        <RankedList title="Positive expressions" hint="Praise words and phrases used across reviews." items={patterns.positiveExpressions} label={(e) => e.term} count={exprCount} tone="positive" onPick={(e) => onExpression(e.term)} empty="No positive expressions found." />
        <RankedList title="Negative expressions" hint="Criticism words and phrases, including negated praise such as “not helpful”." items={patterns.negativeExpressions} label={(e) => e.term} count={exprCount} tone="negative" onPick={(e) => onExpression(e.term)} empty="No negative expressions found." />
      </div>

      <div className="flex gap-3 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <p>
          <span className="font-medium text-foreground">Approximate word relationships.</span> The lists below pair a
          topic with sentiment words found within about five words of it in the same sentence. They suggest what people
          praise or criticise, but they are not verified topic-specific sentiment — check the reviews before drawing conclusions.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <RankedList title="Praise associations" hint="Topic ↔ nearby praise expression" items={patterns.praise} label={pairLabel} count={(a) => a.count} tone="positive" onPick={(a) => onAssociation(a.topic, a.expression)} empty="No praise associations found." />
        <RankedList title="Criticism associations" hint="Topic ↔ nearby criticism expression" items={patterns.criticism} label={pairLabel} count={(a) => a.count} tone="negative" onPick={(a) => onAssociation(a.topic, a.expression)} empty="No criticism associations found." />
      </div>
    </div>
  );
}
