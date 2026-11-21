import type { AnalyzedReview, Sentiment } from "./types";

/**
 * Small, cross-industry business concepts. These are keyword matches, not
 * industry identification, topic modeling, or topic-specific sentiment.
 * Specific product/industry terms belong in automatic term discovery instead.
 */
const RULES = [
  {
    name: "Pricing & value",
    words:
      "price prices priced pricing cost costs costly expensive overpriced cheap cheaper cheapest affordable affordability value worth money dollar dollars fee fees budget payment charge charges charged overcharged discount discounts",
    phrases: ["rip off", "value for money", "worth the money", "too pricey"],
  },
  {
    name: "Staff & service",
    words:
      "service services staff employee employees cashier cashiers manager managers representative representatives receptionist receptionists personnel support",
    phrases: ["customer service", "front desk", "wait staff", "support team"],
  },
  {
    name: "Waiting & timing",
    words:
      "wait waits waited waiting delay delays delayed lateness queue queues punctuality",
    phrases: [
      "slow service",
      "slow delivery",
      "slow shipping",
      "long wait",
      "wait time",
      "waiting time",
      "took forever",
      "on time",
    ],
  },
  {
    name: "Quality",
    words:
      "quality qualities defective defect defects broken damaged damage faulty durable durability flimsy craftsmanship workmanship scratch scratches clean cleanliness dirty filthy",
    phrases: ["poor quality", "fell apart", "stopped working"],
  },
  {
    name: "Availability",
    words:
      "availability available unavailable stock inventory restocked appointment appointments booking bookings booked reservation reservations",
    phrases: [
      "out of stock",
      "sold out",
      "fully booked",
      "in stock",
      "no availability",
    ],
  },
] as const;

const wholeWords = (s: string) => s.split(" ").filter(Boolean);

function buildIndex(section: "words" | "phrases") {
  const index = new Map<string, string[]>();
  for (const rule of RULES) {
    for (const term of section === "words"
      ? wholeWords(rule.words)
      : rule.phrases) {
      const entries = index.get(term) ?? [];
      entries.push(rule.name);
      index.set(term, entries);
    }
  }
  return index;
}

const WORD_INDEX = buildIndex("words");
const PHRASE_INDEX = buildIndex("phrases");
const NAMES = RULES.map((rule) => rule.name);
const PHRASE_STARTS = new Set(
  [...PHRASE_INDEX.keys()].map((phrase) => phrase.split(" ")[0]),
);

/** Called with already-tokenized sentences, avoiding a second NLP pass. */
export function detectBusinessTopics(
  sentences: readonly string[][],
  originalText: string,
): string[] {
  const matched = new Set<string>();
  // A currency amount alone indicates pricing was discussed (e.g. "$30.00").
  if (/[$£€]\s*\d/.test(originalText)) matched.add("Pricing & value");

  for (const tokens of sentences) {
    for (let i = 0; i < tokens.length; i++) {
      const word = tokens[i]!;
      for (const topic of WORD_INDEX.get(word) ?? []) {
        // "wait staff" describes employees, not a delay.
        if (
          topic === "Waiting & timing" &&
          word === "wait" &&
          tokens[i + 1] === "staff"
        )
          continue;
        matched.add(topic);
      }
      if (PHRASE_STARTS.has(word) && i + 1 < tokens.length) {
        const phrase2 = `${word} ${tokens[i + 1]}`;
        for (const topic of PHRASE_INDEX.get(phrase2) ?? []) matched.add(topic);
        if (i + 2 < tokens.length) {
          const phrase3 = `${phrase2} ${tokens[i + 2]}`;
          for (const topic of PHRASE_INDEX.get(phrase3) ?? [])
            matched.add(topic);
        }
      }
    }
  }
  return NAMES.filter((name) => matched.has(name));
}

export interface BusinessTopicStat {
  topic: string;
  count: number;
  /** These counts use whole-review VADER sentiment, not topic-specific sentiment. */
  sentiments: Record<Sentiment, number>;
}

export function summarizeBusinessTopics(
  reviews: readonly AnalyzedReview[],
): BusinessTopicStat[] {
  const counts = new Map<string, BusinessTopicStat>();
  for (const review of reviews) {
    for (const topic of new Set(review.businessTopics ?? [])) {
      let stat = counts.get(topic);
      if (!stat) {
        stat = {
          topic,
          count: 0,
          sentiments: { positive: 0, negative: 0, neutral: 0 },
        };
        counts.set(topic, stat);
      }
      stat.count++;
      stat.sentiments[review.sentiment]++;
    }
  }
  return [...counts.values()].sort(
    (a, b) => b.count - a.count || a.topic.localeCompare(b.topic),
  );
}
