import { describe, expect, it } from "vitest";
import { classify, loadScorer, scoreText } from "./sentiment";
import {
  correctMisspellings,
  findRecurringSpellcheckWords,
  type SpellChecker,
} from "./text";
import { extractPatterns, type WordValence } from "./patterns";
import { analyzeWithScorer, analyzeTexts, matchesFilter } from "./analyze";
import { EMPTY_FILTER } from "./types";
import { extractReviews, parseCsvText, CsvImportError } from "@/lib/csv-import";
import { escapeHtml } from "@/lib/exporters";

describe("sentiment thresholds", () => {
  it("classifies compound >= 0.05 as positive", () => {
    expect(classify(0.05)).toBe("positive");
    expect(classify(0.9)).toBe("positive");
  });
  it("classifies compound <= -0.05 as negative", () => {
    expect(classify(-0.05)).toBe("negative");
    expect(classify(-0.6)).toBe("negative");
  });
  it("classifies values between the thresholds as neutral", () => {
    expect(classify(0.0499)).toBe("neutral");
    expect(classify(-0.0499)).toBe("neutral");
    expect(classify(0)).toBe("neutral");
  });
});

describe("misspelling correction", () => {
  it("fixes known misspellings and keeps capitalisation", () => {
    expect(correctMisspellings("Amazng food, terible service")).toBe(
      "Amazing food, terrible service",
    );
    expect(correctMisspellings("GR8")).toBe("GREAT");
    expect(correctMisspellings("awfull servce and delivry")).toBe(
      "awful service and delivery",
    );
  });
  it("limits costly suggestions to recurring words in large datasets", () => {
    const repeated = findRecurringSpellcheckWords([
      "wondeerful breakfast; awfull drink",
      "wondeerful lunch, www.wondeerful.com and wondeerful@example.com",
      "a seperate review",
    ]);
    expect(repeated.has("wondeerful")).toBe(true);
    expect(repeated.has("seperate")).toBe(false);

    let suggestions = 0;
    const spell: SpellChecker = {
      correct: (word) => word !== "wondeerful" && word !== "seperate",
      suggest: (word) => {
        suggestions++;
        return word === "wondeerful"
          ? ["wonderful", "wonderfully"]
          : ["separate"];
      },
    };
    const stats = { suggestionCalls: 0, cacheHits: 0, rareTokensSkipped: 0 };
    expect(
      correctMisspellings("seperate and wondeerful", spell, repeated, stats),
    ).toBe("seperate and wonderful");
    expect(
      correctMisspellings("wondeerful again", spell, repeated, stats),
    ).toBe("wonderful again");
    expect(suggestions).toBe(1);
    expect(stats.suggestionCalls).toBe(1);
    expect(stats.cacheHits).toBeGreaterThan(0);
    expect(stats.rareTokensSkipped).toBeGreaterThan(0);
  });

  it("never changes URLs or email addresses while fixing words", () => {
    const spell: SpellChecker = {
      correct: (word) => word !== "wondeerful",
      suggest: (word) =>
        word === "wondeerful" ? ["wonderful", "wonderfully"] : [],
    };
    const original =
      "https://wondeerful.example wondeerful@example.com wondeerful";
    expect(correctMisspellings(original, spell)).toBe(
      "https://wondeerful.example wondeerful@example.com wonderful",
    );
  });

  it("uses nspell for a clearly better suggestion, but not ambiguous words or brand names", () => {
    const dictionary: SpellChecker = {
      correct: (word) => !["wondeerful", "bannana", "starbuks"].includes(word),
      suggest: (word) =>
        ({
          wondeerful: ["wonderful", "wonderfully"],
          bannana: ["banana", "bandana"],
          starbuks: ["starbucks"],
        })[word] ?? [],
    };
    expect(correctMisspellings("wondeerful", dictionary)).toBe("wonderful");
    expect(correctMisspellings("Starbuks and bannana", dictionary)).toBe(
      "Starbuks and bannana",
    );
  });
});

describe("analysis", () => {
  it("scores the corrected text but preserves the original review", async () => {
    const scorer = await loadScorer();
    const original = "Amazng coffee";
    const a = analyzeWithScorer(scorer, [original], {
      id: "x",
      name: "t",
      sourceName: "s",
      textColumn: "c",
      now: "n",
    });
    expect(a.reviews[0]?.text).toBe(original);
    expect(a.reviews[0]?.sentiment).toBe("positive");
  });
  it("reuses corrected text for topic extraction and VADER classification", async () => {
    const scorer = await loadScorer();
    const reviews = ["Awfull servce", "awful service", "Good servce"];
    const a = analyzeWithScorer(scorer, reviews, {
      id: "x",
      name: "t",
      sourceName: "s",
      textColumn: "c",
      now: "n",
    });
    expect(a.reviews[0]?.text).toBe("Awfull servce");
    expect(a.reviews[0]?.sentiment).toBe("negative");
    expect(
      a.patterns.topics.some((t) => t.term === "service" && t.count === 3),
    ).toBe(true);
    expect(a.patterns.topics.some((t) => t.term === "servce")).toBe(false);
  });
});

describe("pattern analysis", () => {
  const valence: WordValence = (w) =>
    ({ friendly: 1, rude: -1, good: 1 })[w] ?? 0;
  const texts = [
    "The staff were friendly.",
    "Staff was rude today.",
    "Coffee was good. Staff friendly.",
    "Coffee was not good.",
  ];
  it("ranks topics by number of reviews mentioning them", () => {
    const { patterns } = extractPatterns(texts, valence);
    expect(patterns.topics[0]).toMatchObject({ term: "staff", count: 3 });
    expect(patterns.topics[1]).toMatchObject({ term: "coffee", count: 2 });
  });
  it("splits nearby sentiment words into praise and criticism, flipping negations", () => {
    const { patterns } = extractPatterns(texts, valence);
    expect(patterns.praise).toContainEqual({
      topic: "staff",
      expression: "friendly",
      polarity: "positive",
      count: 2,
    });
    expect(patterns.criticism).toContainEqual({
      topic: "staff",
      expression: "rude",
      polarity: "negative",
      count: 1,
    });
    expect(patterns.criticism).toContainEqual({
      topic: "coffee",
      expression: "not good",
      polarity: "negative",
      count: 1,
    });
  });
  it("combines topic and sentiment filters", async () => {
    const scorer = await loadScorer();
    const a = analyzeWithScorer(scorer, texts, {
      id: "x",
      name: "t",
      sourceName: "s",
      textColumn: "c",
      now: "n",
    });
    const staffPositive = a.reviews.filter((r) =>
      matchesFilter(r, {
        ...EMPTY_FILTER,
        topic: "staff",
        sentiment: "positive",
      }),
    );
    expect(staffPositive.map((r) => r.id)).toEqual([1, 3]);
  });
});

describe("csv import", () => {
  it("ignores empty reviews and counts them", () => {
    const csv = parseCsvText("id,review\n1,Great\n2,\n3,  \n4,Bad", "f.csv");
    expect(extractReviews(csv.rows, 1)).toEqual({
      texts: ["Great", "Bad"],
      emptyCount: 2,
    });
  });
  it("rejects files with no data rows", () => {
    expect(() => parseCsvText("review\n", "f.csv")).toThrow(CsvImportError);
  });
});

describe("html escaping", () => {
  it("escapes user text", () => {
    expect(escapeHtml(`<script>"x"&'y'</script>`)).toBe(
      "&lt;script&gt;&quot;x&quot;&amp;&#39;y&#39;&lt;/script&gt;",
    );
  });
});

describe("large-review pipeline", () => {
  it("normalizes excessive punctuation while preserving original reviews", async () => {
    const scorer = await loadScorer();
    const original = "Love!!!! i got the green and it goes with so much!";
    const a = analyzeWithScorer(scorer, [original], {
      id: "a",
      name: "test",
      sourceName: "s",
      textColumn: "review",
      now: "n",
    });
    expect(a.reviews[0]!.text).toBe(original);
    expect(a.reviews[0]!.sentiment).toBe("positive");
  });

  it("returns all reviews and progress after batched analysis", async () => {
    const stages: string[] = [];
    const original = ["Awfull servce", "awful service", "Good servce"];
    const a = await analyzeTexts(
      original,
      {
        name: "test",
        sourceName: "s.csv",
        textColumn: "review",
      },
      (p) => stages.push(p.stage),
    );
    expect(a.summary.total).toBe(3);
    expect(a.reviews.map((r) => r.text)).toEqual(original);
    expect(
      a.patterns.topics.some((t) => t.term === "service" && t.count === 3),
    ).toBe(true);
    expect(stages).toContain("Checking spelling");
    expect(stages).toContain("Finding patterns");
    expect(stages).toContain("Scoring sentiment");
  });
});

describe("business topic categories", () => {
  it("groups related price expressions and currency amounts per review", async () => {
    const scorer = await loadScorer();
    const reviews = [
      "The price was expensive, but staff were friendly.",
      "Paid $30 for the food. Way too costly.",
      "Quality fabric, comfortable fit and good sizing.",
      "The wait staff were friendly and quick.",
    ];
    const a = analyzeWithScorer(scorer, reviews, {
      id: "category",
      name: "test",
      sourceName: "test.csv",
      textColumn: "review",
      now: "n",
    });
    const pricing = a.patterns.businessTopics?.find(
      (t) => t.topic === "Pricing & value",
    );
    expect(pricing?.count).toBe(2);
    expect(
      pricing && Object.values(pricing.sentiments).reduce((a, n) => a + n, 0),
    ).toBe(2);
    expect(a.reviews[0]?.businessTopics).toContain("Staff & service");
    expect(a.reviews[1]?.businessTopics).toEqual(["Pricing & value"]);
    expect(a.reviews[2]?.businessTopics).toEqual(["Quality & condition"]);
    // "wait staff" shouldn't be read as a complaint about waiting time.
    expect(a.reviews[3]?.businessTopics).not.toContain("Waiting & timing");
    expect(a.reviews[3]?.businessTopics).toContain("Staff & service");
  });

  it("uses only cross-industry categories while leaving industry terms in automatic discovery", () => {
    const texts = [
      "The dress has lovely sleeves, zipper and fabric.",
      "The sleeves and zipper fit the dress beautifully.",
      "The pizza and chicken were delicious.",
      "The pizza and chicken portions were generous.",
    ];
    const { patterns, perReview } = extractPatterns(texts, () => 0);
    expect(perReview.every((r) => r.businessTopics.length === 0)).toBe(true);
    expect(
      patterns.topics.some((t) => t.term === "sleeves" && t.count === 2),
    ).toBe(true);
    expect(
      patterns.topics.some((t) => t.term === "pizza" && t.count === 2),
    ).toBe(true);
  });

  it("recognizes general business concerns without an industry selector", () => {
    const { perReview } = extractPatterns(
      [
        "Overpriced by $30 and the customer service was rude.",
        "The appointment was unavailable and the wait took forever.",
        "The item was damaged and stopped working.",
      ],
      () => 0,
    );
    expect(perReview[0]?.businessTopics).toEqual([
      "Pricing & value",
      "Staff & service",
    ]);
    expect(perReview[1]?.businessTopics).toEqual([
      "Waiting & timing",
      "Availability",
    ]);
    expect(perReview[2]?.businessTopics).toEqual(["Quality & condition"]);
  });

  it("filters by category, independently and together with sentiment", async () => {
    const scorer = await loadScorer();
    const a = analyzeWithScorer(
      scorer,
      [
        "Expensive coffee and bad service.",
        "Excellent coffee and friendly staff.",
        "The price was affordable.",
      ],
      {
        id: "filter",
        name: "filter",
        sourceName: "x",
        textColumn: "x",
        now: "n",
      },
    );
    const pricing = a.reviews.filter((r) =>
      matchesFilter(r, { ...EMPTY_FILTER, businessTopic: "Pricing & value" }),
    );
    expect(pricing.map((r) => r.id)).toEqual([1, 3]);
    const positivePricing = a.reviews.filter((r) =>
      matchesFilter(r, {
        ...EMPTY_FILTER,
        businessTopic: "Pricing & value",
        sentiment: "positive",
      }),
    );
    expect(
      positivePricing.every(
        (r) =>
          r.sentiment === "positive" &&
          r.businessTopics?.includes("Pricing & value"),
      ),
    ).toBe(true);
  });

  it("removes generic terms while retaining useful word discovery", () => {
    const { patterns } = extractPatterns(
      [
        "Like, pretty well another time. The price was high.",
        "I like this a lot. The price is cheap.",
        "I liked the service; price is reasonable.",
      ],
      () => 0,
    );
    for (const noise of ["like", "pretty", "well", "another"]) {
      expect(patterns.topics.some((t) => t.term === noise)).toBe(false);
    }
    expect(patterns.topics.some((t) => t.term === "price")).toBe(true);
  });

  it("preserves categories in CSV/HTML/JSON while allowing old JSON backups", async () => {
    const scorer = await loadScorer();
    const a = analyzeWithScorer(
      scorer,
      ["Prices were too high, but staff were friendly."],
      {
        id: "export",
        name: "export",
        sourceName: "x",
        textColumn: "x",
        now: "n",
      },
    );
    const { reviewsToCsv, buildHtmlReport, analysisToJson, parseAnalysisJson } =
      await import("@/lib/exporters");
    expect(reviewsToCsv(a)).toContain("business_topics");
    expect(reviewsToCsv(a)).toContain("Pricing & value");
    expect(buildHtmlReport(a)).toContain("Business topics");
    expect(buildHtmlReport(a)).toContain("Pricing &amp; value");
    expect(
      parseAnalysisJson(analysisToJson(a)).patterns.businessTopics?.[0]?.count,
    ).toBe(1);
    // Analyses produced before these categories existed must remain importable.
    const old = JSON.parse(analysisToJson(a));
    delete old.analysis.patterns.businessTopics;
    for (const review of old.analysis.reviews) delete review.businessTopics;
    const restored = parseAnalysisJson(JSON.stringify(old));
    expect(restored.summary.total).toBe(1);
    expect(restored.patterns.businessTopics).toBeUndefined();
  });
});
