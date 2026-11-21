export type Sentiment = "positive" | "neutral" | "negative";
export type Polarity = "positive" | "negative";

export interface AnalyzedReview {
  id: number;
  /** Original review text, never modified. */
  text: string;
  compound: number;
  pos: number;
  neu: number;
  neg: number;
  sentiment: Sentiment;
  /** Ranked topics (words/phrases) mentioned in this review. */
  topics: string[];
  /** Grouped business concepts found in this review. */
  businessTopics?: string[] | undefined;
  /** Sentiment expressions found in this review (e.g. "friendly", "not good"). */
  expressions: string[];
  /** Topic/expression pairs found within the proximity window, encoded as "topic|expression". */
  pairs: string[];
}

export interface TopicStat {
  term: string;
  kind: "word" | "phrase";
  count: number;
}

export interface ExpressionStat {
  term: string;
  polarity: Polarity;
  count: number;
}

export interface AssociationStat {
  topic: string;
  expression: string;
  polarity: Polarity;
  count: number;
}

export interface Patterns {
  /** Grouped business concepts; absent from analyses saved by older versions. */
  businessTopics?: import("./business-topics").BusinessTopicStat[] | undefined;
  topics: TopicStat[];
  positiveExpressions: ExpressionStat[];
  negativeExpressions: ExpressionStat[];
  praise: AssociationStat[];
  criticism: AssociationStat[];
}

export interface Summary {
  total: number;
  counts: Record<Sentiment, number>;
  averageCompound: number;
}

export interface Analysis {
  version: 1;
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  sourceName: string;
  textColumn: string;
  reviews: AnalyzedReview[];
  summary: Summary;
  patterns: Patterns;
}

export interface ReviewFilter {
  search: string;
  sentiment: Sentiment | "all";
  topic: string | null;
  businessTopic?: string | null;
  expression: string | null;
  /** Additional filters added manually in Reviews; all must match. */
  extraBusinessTopics?: string[];
  extraTopics?: string[];
  extraExpressions?: string[];
}

export const EMPTY_FILTER: ReviewFilter = {
  search: "",
  sentiment: "all",
  topic: null,
  businessTopic: null,
  expression: null,
  extraBusinessTopics: [],
  extraTopics: [],
  extraExpressions: [],
};

export const pairKey = (topic: string, expression: string) => `${topic}|${expression}`;
