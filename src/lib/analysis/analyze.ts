import type {
  Analysis,
  AnalyzedReview,
  ReviewFilter,
  Sentiment,
  Summary,
} from "./types";
import { pairKey } from "./types";
import { summarizeBusinessTopics } from "./business-topics";
import { loadScorer, scoreText, type Scorer } from "./sentiment";
import { createValence, extractPatterns, extractPatternsBatched } from "./patterns";
import {
  correctMisspellings,
  findRecurringSpellcheckWords,
  type SpellChecker,
  type SpellCorrectionStats,
} from "./text";

const round = (n: number) => Math.round(n * 10000) / 10000;

export function summarize(
  reviews: Pick<AnalyzedReview, "sentiment" | "compound">[],
): Summary {
  const counts: Record<Sentiment, number> = {
    positive: 0,
    neutral: 0,
    negative: 0,
  };
  let sum = 0;
  for (const r of reviews) {
    counts[r.sentiment] += 1;
    sum += r.compound;
  }
  return {
    total: reviews.length,
    counts,
    averageCompound: reviews.length ? round(sum / reviews.length) : 0,
  };
}

export function analyzeWithScorer(
  scorer: Scorer,
  texts: string[],
  meta: {
    id: string;
    name: string;
    sourceName: string;
    textColumn: string;
    now: string;
  },
  spell?: SpellChecker,
): Analysis {
  // Normalize once and reuse exactly the same corrected text for VADER and Patterns.
  const normalizedTexts = texts.map((text) => correctMisspellings(text, spell));
  const { patterns, perReview } = extractPatterns(
    normalizedTexts,
    createValence(scorer),
  );
  const reviews: AnalyzedReview[] = texts.map((text, i) => {
    const s = scoreText(scorer, normalizedTexts[i] ?? text);
    return {
      id: i + 1,
      text,
      compound: s.compound,
      pos: s.pos,
      neu: s.neu,
      neg: s.neg,
      sentiment: s.sentiment,
      topics: perReview[i]?.topics ?? [],
      businessTopics: perReview[i]?.businessTopics ?? [],
      expressions: perReview[i]?.expressions ?? [],
      pairs: perReview[i]?.pairs ?? [],
    };
  });
  patterns.businessTopics = summarizeBusinessTopics(reviews);
  return {
    version: 1,
    id: meta.id,
    name: meta.name,
    createdAt: meta.now,
    updatedAt: meta.now,
    sourceName: meta.sourceName,
    textColumn: meta.textColumn,
    reviews,
    summary: summarize(reviews),
    patterns,
  };
}

export interface AnalysisProgress {
  stage: "Checking spelling" | "Finding patterns" | "Scoring sentiment";
  percent: number;
}

/** Yield once per batch so large imports keep the browser responsive. */
const yieldToBrowser = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

export async function analyzeTexts(
  texts: string[],
  meta: { name: string; sourceName: string; textColumn: string },
  onProgress?: (progress: AnalysisProgress) => void,
): Promise<Analysis> {
  // Development-only timing: reports aggregate durations, never customer review text.
  const analysisStartedAt = performance.now();
  const [scorer, spell] = await Promise.all([
    loadScorer(),
    import("./spellcheck").then(({ loadSpellChecker }) => loadSpellChecker()),
  ]);
  const librariesLoadedAt = performance.now();

  const total = texts.length;
  // Large files favor frequent misspellings rather than generating expensive
  // suggestions for every unique brand name or one-off token.
  // Small files retain the full nspell correction behavior.
  const frequentWords = total >= 5_000
    ? findRecurringSpellcheckWords(texts)
    : undefined;
  const spellingStats: SpellCorrectionStats = {
    suggestionCalls: 0,
    cacheHits: 0,
    rareTokensSkipped: 0,
  };
  const normalizedTexts: string[] = [];
  for (let i = 0; i < total; i++) {
    normalizedTexts.push(correctMisspellings(texts[i]!, spell, frequentWords, spellingStats));
    if ((i + 1) % 400 === 0) {
      onProgress?.({ stage: "Checking spelling", percent: Math.round((i + 1) / total * 30) });
      await yieldToBrowser();
    }
  }
  onProgress?.({ stage: "Checking spelling", percent: 30 });
  const spellingFinishedAt = performance.now();
  await yieldToBrowser();

  const { patterns, perReview } = await extractPatternsBatched(
    normalizedTexts,
    createValence(scorer),
    (done) => onProgress?.({ stage: "Finding patterns", percent: 30 + Math.round(done / total * 35) }),
  );
  const patternsFinishedAt = performance.now();
  await yieldToBrowser();

  const reviews: AnalyzedReview[] = [];
  for (let i = 0; i < total; i++) {
    const text = texts[i]!;
    const s = scoreText(scorer, normalizedTexts[i]!);
    reviews.push({
      id: i + 1,
      text,
      compound: s.compound,
      pos: s.pos,
      neu: s.neu,
      neg: s.neg,
      sentiment: s.sentiment,
      topics: perReview[i]?.topics ?? [],
      businessTopics: perReview[i]?.businessTopics ?? [],
      expressions: perReview[i]?.expressions ?? [],
      pairs: perReview[i]?.pairs ?? [],
    });
    if ((i + 1) % 400 === 0) {
      onProgress?.({ stage: "Scoring sentiment", percent: 65 + Math.round((i + 1) / total * 35) });
      await yieldToBrowser();
    }
  }
  onProgress?.({ stage: "Scoring sentiment", percent: 100 });
  const scoringFinishedAt = performance.now();
  const seconds = (end: number, start: number) => Math.round((end - start) / 10) / 100;
  console.info(`[Customer Feedback Analyzer] Timing for ${total.toLocaleString()} reviews (seconds; no review text logged):`);
  console.table([
    { Stage: "Load libraries", Seconds: seconds(librariesLoadedAt, analysisStartedAt) },
    { Stage: "Spelling correction", Seconds: seconds(spellingFinishedAt, librariesLoadedAt) },
    { Stage: "Topics and associations", Seconds: seconds(patternsFinishedAt, spellingFinishedAt) },
    { Stage: "VADER sentiment scoring", Seconds: seconds(scoringFinishedAt, patternsFinishedAt) },
    { Stage: "TOTAL", Seconds: seconds(scoringFinishedAt, analysisStartedAt) },
  ]);
  console.info("[Customer Feedback Analyzer] Spelling diagnostics (counts only):", spellingStats);
  patterns.businessTopics = summarizeBusinessTopics(reviews);
  const now = new Date().toISOString();
  return {
    version: 1,
    id: crypto.randomUUID(),
    name: meta.name,
    createdAt: now,
    updatedAt: now,
    sourceName: meta.sourceName,
    textColumn: meta.textColumn,
    reviews,
    summary: summarize(reviews),
    patterns,
  };
}

export function matchesFilter(
  review: AnalyzedReview,
  filter: ReviewFilter,
): boolean {
  if (filter.sentiment !== "all" && review.sentiment !== filter.sentiment)
    return false;
  if (filter.businessTopic && !review.businessTopics?.includes(filter.businessTopic))
    return false;
  if (filter.topic && filter.expression) {
    if (!review.pairs.includes(pairKey(filter.topic, filter.expression)))
      return false;
  } else if (filter.topic) {
    if (!review.topics.includes(filter.topic)) return false;
  } else if (filter.expression) {
    if (!review.expressions.includes(filter.expression)) return false;
  }
  // Additional filters selected within Reviews are combined with AND.
  if (filter.extraBusinessTopics?.some((topic) => !review.businessTopics?.includes(topic))) return false;
  if (filter.extraTopics?.some((topic) => !review.topics.includes(topic))) return false;
  if (filter.extraExpressions?.some((expression) => !review.expressions.includes(expression))) return false;
  const q = filter.search.trim().toLowerCase();
  if (q && !review.text.toLowerCase().includes(q)) return false;
  return true;
}
