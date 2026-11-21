import { Badge } from "@/components/ui/badge";
import type { Sentiment } from "@/lib/analysis/types";

export const SENTIMENT_LABEL: Record<Sentiment, string> = {
  positive: "Positive",
  neutral: "Neutral / Unclear",
  negative: "Negative",
};

export const SENTIMENTS: Sentiment[] = ["positive", "neutral", "negative"];

export function SentimentBadge({ sentiment }: { sentiment: Sentiment }) {
  return <Badge variant={sentiment}>{SENTIMENT_LABEL[sentiment]}</Badge>;
}

export const formatScore = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n).toFixed(3);
export const percent = (n: number, total: number) =>
  total ? `${Math.round((n / total) * 1000) / 10}%` : "0%";
