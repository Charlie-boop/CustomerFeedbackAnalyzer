import type { VaderScores } from "vader-sentiment";
import type { Sentiment } from "./types";

export interface Scorer {
  polarity_scores(text: string): VaderScores;
}

export const POSITIVE_THRESHOLD = 0.05;
export const NEGATIVE_THRESHOLD = -0.05;

export function classify(compound: number): Sentiment {
  if (compound >= POSITIVE_THRESHOLD) return "positive";
  if (compound <= NEGATIVE_THRESHOLD) return "negative";
  return "neutral";
}

/** Load VADER only when a browser analysis begins. */
export async function loadScorer(): Promise<Scorer> {
  const mod = (await import("vader-sentiment")) as unknown as {
    SentimentIntensityAnalyzer?: Scorer;
    default?: { SentimentIntensityAnalyzer?: Scorer };
  };
  const scorer = mod.SentimentIntensityAnalyzer ?? mod.default?.SentimentIntensityAnalyzer;
  if (!scorer) throw new Error("Sentiment analyzer failed to load.");
  return scorer;
}

/** Input must already have undergone spelling correction when appropriate. */
export function scoreText(scorer: Scorer, text: string) {
  // Avoid the JS VADER implementation's failure on four or more exclamation marks.
  const scores = scorer.polarity_scores(text.replace(/!{4,}/g, "!!!"));
  return { ...scores, sentiment: classify(scores.compound) };
}
