import type { Scorer } from "./sentiment";
import { detectBusinessTopics } from "./business-topics";
import type {
  AssociationStat,
  ExpressionStat,
  Patterns,
  Polarity,
  TopicStat,
} from "./types";
import { pairKey } from "./types";
import { CLAUSE_BREAK, STOPWORDS, isNegation, tokenizeSentences } from "./text";

/** Returns >0 for praise words, <0 for criticism words, 0 otherwise. */
export type WordValence = (word: string) => number;

/** Words VADER scores that are usually not sentiment in reviews ("I'd like", "kind of"). */
const AMBIGUOUS = new Set(["like", "pretty", "kind", "well", "please", "yes", "no", "sure", "want", "wanted", "matter", "care", "god", "true"]);

/**
 * Small supplementary lexicon for common review words VADER does not score.
 * Used only for pattern analysis; it never changes VADER classifications.
 */
export const SUPPLEMENTARY_LEXICON: Record<string, number> = {
  slow: -1, cold: -1, overpriced: -1, expensive: -1, stale: -1, bland: -1, soggy: -1,
  burnt: -1, greasy: -1, crowded: -1, late: -1, lukewarm: -1, undercooked: -1,
  overcooked: -1, rushed: -1, unprofessional: -1, sticky: -1, cramped: -1, loud: -1,
  fast: 1, quick: 1, cozy: 1, tasty: 1, affordable: 1, attentive: 1, knowledgeable: 1,
  spotless: 1, efficient: 1, flaky: 1, reasonable: 1, prompt: 1, spacious: 1,
};

export const PROXIMITY_WINDOW = 5;

export function createValence(scorer: Scorer): WordValence {
  const cache = new Map<string, number>();
  return (word) => {
    const cached = cache.get(word);
    if (cached !== undefined) return cached;
    let value = 0;
    if (!AMBIGUOUS.has(word) && !isNegation(word) && word.length > 1 && !/^\d+$/.test(word)) {
      value = SUPPLEMENTARY_LEXICON[word] ?? scorer.polarity_scores(word).compound;
    }
    cache.set(word, value);
    return value;
  };
}

interface Occurrence {
  sentence: number;
  start: number;
  end: number;
}

interface ExpressionHit {
  term: string;
  polarity: Polarity;
  sentence: number;
  index: number;
}

interface ReviewFeatures {
  topicHits: Map<string, Occurrence[]>;
  words: Set<string>;
  phrases: Set<string>;
  expressions: ExpressionHit[];
  businessTopics: string[];
}

const NEGATION_LOOKBACK = 3;

function extractFeatures(text: string, valence: WordValence, normalized = false): ReviewFeatures {
  const topicHits = new Map<string, Occurrence[]>();
  const words = new Set<string>();
  const phrases = new Set<string>();
  const expressions: ExpressionHit[] = [];
  const addHit = (term: string, occ: Occurrence) => {
    const list = topicHits.get(term);
    if (list) list.push(occ);
    else topicHits.set(term, [occ]);
  };

  const sentences = tokenizeSentences(text, normalized);
  const businessTopics = detectBusinessTopics(sentences, text);
  sentences.forEach((tokens, sentence) => {
    const isContent = (t: string | undefined) =>
      !!t &&
      t !== CLAUSE_BREAK &&
      t.length >= 3 &&
      !t.includes("'") &&
      !/\d/.test(t) &&
      !STOPWORDS.has(t) &&
      !isNegation(t) &&
      valence(t) === 0;

    tokens.forEach((token, index) => {
      if (isContent(token)) {
        words.add(token);
        addHit(token, { sentence, start: index, end: index });
        const next = tokens[index + 1];
        if (isContent(next)) {
          const phrase = `${token} ${next}`;
          phrases.add(phrase);
          addHit(phrase, { sentence, start: index, end: index + 1 });
        }
        return;
      }
      if (token === CLAUSE_BREAK) return;
      const score = valence(token);
      if (score === 0) return;
      let negated = false;
      for (let back = 1; back <= NEGATION_LOOKBACK; back++) {
        const prev = tokens[index - back];
        if (!prev || prev === CLAUSE_BREAK) break;
        if (isNegation(prev)) {
          negated = true;
          break;
        }
      }
      const positive = score > 0 !== negated;
      expressions.push({
        term: negated ? `not ${token}` : token,
        polarity: positive ? "positive" : "negative",
        sentence,
        index,
      });
    });
  });

  return { topicHits, words, phrases, expressions, businessTopics };
}

function countInto(map: Map<string, number>, keys: Iterable<string>) {
  for (const key of keys) map.set(key, (map.get(key) ?? 0) + 1);
}

const byCount = <T extends { count: number }>(key: (item: T) => string) => (a: T, b: T) =>
  b.count - a.count || key(a).localeCompare(key(b));

export const LIMITS = { words: 30, phrases: 15, expressions: 20, associations: 20, minReviews: 2 };

export interface PatternResult {
  patterns: Patterns;
  perReview: { topics: string[]; businessTopics: string[]; expressions: string[]; pairs: string[] }[];
}

export function extractPatterns(texts: string[], valence: WordValence): PatternResult {
  return aggregatePatterns(texts.map((text) => extractFeatures(text, valence)));
}

/** Process feature extraction in batches, letting the browser repaint between batches. */
export async function extractPatternsBatched(
  texts: string[],
  valence: WordValence,
  onProgress?: (completed: number) => void,
): Promise<PatternResult> {
  const features: ReviewFeatures[] = [];
  for (let i = 0; i < texts.length; i++) {
    features.push(extractFeatures(texts[i]!, valence, true));
    if ((i + 1) % 400 === 0) {
      onProgress?.(i + 1);
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
  }
  onProgress?.(texts.length);
  return aggregatePatterns(features);
}

function aggregatePatterns(features: ReviewFeatures[]): PatternResult {

  // Rank topics by the number of reviews that mention them.
  const wordCounts = new Map<string, number>();
  const phraseCounts = new Map<string, number>();
  for (const f of features) {
    countInto(wordCounts, f.words);
    countInto(phraseCounts, f.phrases);
  }
  const candidates = (counts: Map<string, number>, kind: TopicStat["kind"]) =>
    [...counts]
      .filter(([, count]) => count >= LIMITS.minReviews)
      .map(([term, count]): TopicStat => ({ term, kind, count }))
      .sort(byCount((t) => t.term));
  const phraseTopics = candidates(phraseCounts, "phrase").slice(0, LIMITS.phrases);
  // Drop a word that only ever appears inside one of the selected phrases (e.g. "oat" in "oat milk").
  const wordTopics = candidates(wordCounts, "word")
    .filter((w) => !phraseTopics.some((p) => p.count === w.count && p.term.split(" ").includes(w.term)))
    .slice(0, LIMITS.words);
  const topics = [...wordTopics, ...phraseTopics].sort(byCount((t) => t.term));
  const topicRank = new Map(topics.map((t, i) => [t.term, i]));

  const expressionCounts = new Map<string, number>();
  const expressionPolarity = new Map<string, Polarity>();
  const pairCounts = new Map<string, number>();
  const pairInfo = new Map<string, { topic: string; expression: string; polarity: Polarity }>();

  const perReview = features.map((f) => {
    const reviewTopics = [...f.topicHits.keys()]
      .filter((term) => topicRank.has(term))
      .sort((a, b) => topicRank.get(a)! - topicRank.get(b)!);

    const reviewExpressions = [...new Set(f.expressions.map((e) => e.term))];
    for (const e of f.expressions) expressionPolarity.set(e.term, e.polarity);
    countInto(expressionCounts, reviewExpressions);

    const pairs = new Set<string>();
    for (const topic of reviewTopics) {
      for (const occ of f.topicHits.get(topic)!) {
        for (const e of f.expressions) {
          if (e.sentence !== occ.sentence) continue;
          const distance = e.index < occ.start ? occ.start - e.index : e.index - occ.end;
          if (distance > PROXIMITY_WINDOW) continue;
          const key = pairKey(topic, e.term);
          pairs.add(key);
          pairInfo.set(key, { topic, expression: e.term, polarity: e.polarity });
        }
      }
    }
    countInto(pairCounts, pairs);
    return { topics: reviewTopics, businessTopics: f.businessTopics, expressions: reviewExpressions, pairs: [...pairs] };
  });

  const expressionStats = [...expressionCounts]
    .map(([term, count]): ExpressionStat => ({ term, count, polarity: expressionPolarity.get(term)! }))
    .sort(byCount((e) => e.term));
  const associationStats = [...pairCounts]
    .map(([key, count]): AssociationStat => ({ ...pairInfo.get(key)!, count }))
    .sort(byCount((a) => a.topic + a.expression));

  return {
    patterns: {
      topics,
      positiveExpressions: expressionStats.filter((e) => e.polarity === "positive").slice(0, LIMITS.expressions),
      negativeExpressions: expressionStats.filter((e) => e.polarity === "negative").slice(0, LIMITS.expressions),
      praise: associationStats.filter((a) => a.polarity === "positive").slice(0, LIMITS.associations),
      criticism: associationStats.filter((a) => a.polarity === "negative").slice(0, LIMITS.associations),
    },
    perReview,
  };
}
