/** Common sentiment-related misspellings, corrected before VADER scoring. */
export const MISSPELLINGS: Record<string, string> = {
  amazng: "amazing",
  amazin: "amazing",
  awsome: "awesome",
  awesom: "awesome",
  excelent: "excellent",
  exellent: "excellent",
  fantastik: "fantastic",
  perfekt: "perfect",
  wonderfull: "wonderful",
  beautifull: "beautiful",
  delicous: "delicious",
  delicios: "delicious",
  delish: "delicious",
  frendly: "friendly",
  freindly: "friendly",
  unfrendly: "unfriendly",
  helpfull: "helpful",
  unhelpfull: "unhelpful",
  pleasent: "pleasant",
  recomend: "recommend",
  reccomend: "recommend",
  recomended: "recommended",
  reccomended: "recommended",
  satisifed: "satisfied",
  luv: "love",
  gud: "good",
  gr8: "great",
  terible: "terrible",
  terrable: "terrible",
  horible: "horrible",
  horrable: "horrible",
  aweful: "awful",
  awfull: "awful",
  servce: "service",
  delivry: "delivery",
  disapointed: "disappointed",
  dissapointed: "disappointed",
  disapointing: "disappointing",
  dissapointing: "disappointing",
  rediculous: "ridiculous",
  unprofesional: "unprofessional",
};

/** Small interface so spell correction can be tested independently of nspell. */
export interface SpellChecker {
  correct(word: string): boolean;
  suggest(word: string): string[];
}

/** Levenshtein distance for conservatively judging nspell suggestions. */
function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current.push(
        Math.min(
          previous[j]! + 1,
          current[j - 1]! + 1,
          previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
        ),
      );
    }
    previous = current;
  }
  return previous[b.length]!;
}

/**
 * Automatically accept only a single clearly best spelling suggestion.
 * Leave names, mixed-case brands, slang and ambiguous suggestions alone.
 */
function suggestedCorrection(
  word: string,
  spell: SpellChecker,
  stats?: SpellCorrectionStats,
): string | null {
  if (!/^[a-z]{5,}$/.test(word) || spell.correct(word)) return null;
  if (stats) stats.suggestionCalls += 1;
  const candidates = [
    ...new Set(spell.suggest(word).map((s) => s.toLowerCase())),
  ]
    .filter((s) => /^[a-z]+$/.test(s) && s !== word)
    .map((s) => ({ word: s, distance: editDistance(word, s) }))
    .sort((a, b) => a.distance - b.distance);
  const best = candidates[0];
  if (!best || best.distance > 2) return null;
  // Ties are genuinely ambiguous; don't guess.
  if (candidates[1] && candidates[1].distance === best.distance) return null;
  return best.word;
}

function matchCase(original: string, replacement: string) {
  if (original.length > 1 && original === original.toUpperCase())
    return replacement.toUpperCase();
  const first = original.charAt(0);
  if (first !== first.toLowerCase()) {
    return replacement.charAt(0).toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

// Cache BOTH accepted corrections and unchanged words across reviews.
// The cache is scoped to the loaded spellchecker, including between analyses.
const suggestionCaches = new WeakMap<SpellChecker, Map<string, string | null>>();

export interface SpellCorrectionStats {
  suggestionCalls: number;
  cacheHits: number;
  rareTokensSkipped: number;
}

// Protect URLs and emails from word-by-word correction; all other tokens are
// matched with the same expression when counting repeated words.
const SPELL_TOKENS = /(?:https?:\/\/|www\.)[^\s]+|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|[A-Za-z0-9']+/gi;
const isPossibleWord = (word: string) =>
  word.length >= 5 && word.length <= 20 && /^[a-z]+$/.test(word);

/**
 * In large datasets, identify words occurring at least twice. Rare unknown
 * words are more likely to be brand names or one-off errors; don't spend
 * expensive nspell.suggest() calls on them.
 * Existing explicit misspelling corrections still apply to every review.
 */
export function findRecurringSpellcheckWords(texts: readonly string[]): Set<string> {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const text of texts) {
    for (const match of text.matchAll(SPELL_TOKENS)) {
      const word = match[0];
      if (word !== word.toLowerCase() || !isPossibleWord(word)) continue;
      if (Object.hasOwn(MISSPELLINGS, word)) continue;
      if (seen.has(word)) repeated.add(word);
      else seen.add(word);
    }
  }
  return repeated;
}

/**
 * Return an analysis-only corrected copy; never modify the original.
 * suggestedWords is optional: omit it for full spelling checks (small files),
 * or supply repeated words to avoid slow suggestions for one-offs (large files).
 */
export function correctMisspellings(
  text: string,
  spell?: SpellChecker,
  suggestedWords?: ReadonlySet<string>,
  stats?: SpellCorrectionStats,
): string {
  let cache = spell ? suggestionCaches.get(spell) : undefined;
  if (spell && !cache) {
    cache = new Map<string, string | null>();
    suggestionCaches.set(spell, cache);
  }
  return text.replace(SPELL_TOKENS, (word) => {
    const lower = word.toLowerCase();
    const known = Object.hasOwn(MISSPELLINGS, lower)
      ? MISSPELLINGS[lower]
      : undefined;
    if (known) return matchCase(word, known);

    // Leave URLs, emails, punctuation-bearing tokens, and proper names alone.
    if (!spell || word !== lower || !isPossibleWord(lower)) return word;
    if (suggestedWords && !suggestedWords.has(lower)) {
      if (stats) stats.rareTokensSkipped += 1;
      // Don't cache skips: a smaller or different dataset may warrant correction.
      // This check precedes the cache so results don't depend on prior imports.
      return word;
    }
    if (cache!.has(lower)) {
      if (stats) stats.cacheHits += 1;
      return cache!.get(lower) ?? word;
    }
    const suggestion = suggestedCorrection(lower, spell, stats);
    cache!.set(lower, suggestion);
    return suggestion ?? word;
  });
}

export const CLAUSE_BREAK = ",";

/**
 * Splits text into sentences of lowercase tokens. Commas stay in the token list
 * as CLAUSE_BREAK so two-word phrases never span a comma.
 */
export function tokenizeSentences(text: string, alreadyNormalized = false): string[][] {
  const cleaned = (alreadyNormalized ? text : correctMisspellings(text))
    .toLowerCase()
    .replace(/[\u2018\u2019`´]/g, "'");
  return cleaned
    .split(/[.!?;:\n\r]+/)
    .map((sentence) =>
      sentence
        .replace(/,/g, ` ${CLAUSE_BREAK} `)
        .split(/[^a-z0-9',]+/)
        .map((t) => (t === CLAUSE_BREAK ? t : t.replace(/^'+|'+$/g, "")))
        .filter(Boolean),
    )
    .filter((tokens) => tokens.some((t) => t !== CLAUSE_BREAK));
}

export const NEGATIONS = new Set([
  "not",
  "no",
  "never",
  "nothing",
  "none",
  "nobody",
  "neither",
  "nor",
  "without",
  "hardly",
  "barely",
  "cannot",
  "cant",
  "dont",
  "didnt",
  "doesnt",
  "isnt",
  "wasnt",
  "werent",
  "arent",
  "wont",
  "wouldnt",
  "couldnt",
  "shouldnt",
  "aint",
]);

export function isNegation(token: string) {
  return NEGATIONS.has(token) || token.endsWith("n't");
}

const STOPWORD_LIST = `a about above after again against all almost also although always am among an and any
anyone anything are around as at away be became because been before being below between both but by
came can come comes coming could did do does doing done down during each either else enough etc even ever
every everyone everything few for from further get gets getting go goes going gone got gotten had has have
having he her here hers herself him himself his how however i if in into is it its itself just know last
least less let lot lots made make makes making many may maybe me might mine more most much must my myself
need needed needs next now of off often on once one ones only onto or other others our ours ourselves out
over own per put quite rather really said same say says see seem seemed seems several she should since so
some someone something sometimes soon still such take taken than that the their theirs them themselves then
there these they thing things think this those though through thus till to today together too took toward
under until up upon us use used very via want wanted was way we went were what whatever when where whether
which while who whom whose why will with within would yet you your yours yourself yourselves
im ive id youre theyre weve thats theres dont didnt doesnt isnt wasnt werent arent wont cant couldnt
i'm i've i'd you're they're we've that's there's it's he's she's we're let's
`;

/** Generic review vocabulary that says little about what customers discussed. */
const GENERIC_TERMS = `place places day days visit visited visiting experience experiences
review reviews star stars overall bit little back first second came went go got ordered order orders
again definitely absolutely totally actually literally honestly usually especially probably simply
two three four five ten minute minutes hour hours week weeks month months year years morning night
today yesterday guys guy lady people person someone business company location shop store restaurant
cafe café ask asked told tell said say come try tried trying look looked looks felt feel feels
everything anything nothing something thing things stuff part kind sort lot
kept new old high low long big small full whole half ago times
like pretty well another give gives giving right sure eat eating looking forward tasted time`;

export const STOPWORDS = new Set(
  `${STOPWORD_LIST} ${GENERIC_TERMS}`.split(/\s+/).filter(Boolean),
);
