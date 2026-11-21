/**
 * Small, original, review-oriented phrase lexicon.
 * These are explicit customer expressions, not inferred topic opinions.
 * Keep the list short and unambiguous; each addition should have regression tests.
 */
export const SENTIMENT_PHRASES = [
  { term: "never again", polarity: "negative" },
  { term: "never coming back", polarity: "negative" },
  { term: "never going back", polarity: "negative" },
  { term: "won't be back", polarity: "negative" },
  { term: "will not return", polarity: "negative" },
  { term: "would not recommend", polarity: "negative" },
  { term: "wouldn't recommend", polarity: "negative" },
  { term: "never received", polarity: "negative" },
  { term: "did not receive", polarity: "negative" },
  { term: "didn't receive", polarity: "negative" },
  { term: "never arrived", polarity: "negative" },
  { term: "took forever", polarity: "negative" },
  { term: "so done with", polarity: "negative" },
  { term: "not worth the money", polarity: "negative" },
  { term: "waste of money", polarity: "negative", negateBefore: true },
  { term: "highly recommend", polarity: "positive" },
  { term: "worth every penny", polarity: "positive" },
  { term: "worth the money", polarity: "positive" },
  { term: "exceeded expectations", polarity: "positive" },
  { term: "couldn't be happier", polarity: "positive" },
  { term: "could not be happier", polarity: "positive" },
  { term: "will be back", polarity: "positive", negateBefore: true },
  { term: "will come back", polarity: "positive", negateBefore: true },
  { term: "can't wait to return", polarity: "positive" },
  { term: "will order again", polarity: "positive", negateBefore: true },
] as const;

export type PhrasePolarity = "positive" | "negative";

export interface PhraseHit {
  term: string;
  polarity: PhrasePolarity;
  start: number;
  end: number; // inclusive token offset
}

// Avoid treating "not a waste of money" as a complaint and similar phrases.
const NEGATORS = new Set(["not", "never", "no", "isn't", "wasn't", "don't", "didn't", "won't", "wouldn't"]);

/** Match phrases within a single tokenized sentence, preferring longer overlaps. */
export function findPhraseHits(tokens: readonly string[]): PhraseHit[] {
  const matches: PhraseHit[] = [];
  const covered = new Set<number>();
  const longestFirst = [...SENTIMENT_PHRASES].sort(
    (a, b) => b.term.split(" ").length - a.term.split(" ").length,
  );
  for (const rule of longestFirst) {
    const words = rule.term.split(" ");
    for (let start = 0; start <= tokens.length - words.length; start++) {
      if (!words.every((word, offset) => tokens[start + offset] === word)) continue;
      const end = start + words.length - 1;
      if (Array.from({ length: words.length }, (_, i) => start + i).some((i) => covered.has(i))) continue;
      if ("negateBefore" in rule && rule.negateBefore) {
        if (tokens.slice(Math.max(0, start - 3), start).some((t) => NEGATORS.has(t))) continue;
      }
      matches.push({ term: rule.term, polarity: rule.polarity, start, end });
      for (let i = start; i <= end; i++) covered.add(i);
    }
  }
  return matches.sort((a, b) => a.start - b.start);
}
