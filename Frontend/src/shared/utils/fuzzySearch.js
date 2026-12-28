// Typo-tolerant search. Exact matching always runs first; spelling tolerance is
// used only when the exact search finds nothing.

const normalize = (value) => String(value ?? "").toLowerCase().replace(/\s+/g, " ").trim();

const splitWords = (value) => value.split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);

// How many wrong letters a word may have. Short words and anything with digits
// (order ids, phone numbers) must match exactly.
const allowedTypos = (word) => {
  if (word.length < 4 || /\d/.test(word)) return 0;
  return word.length < 8 ? 1 : 2;
};

// Damerau-Levenshtein distance: insert, delete, replace or swap of two letters.
const editDistance = (a, b) => {
  let twoBack = [];
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, twoBack[j - 2] + 1);
      }
      current[j] = best;
    }
    twoBack = previous;
    previous = current;
  }
  return previous[b.length];
};

const wordMatches = (queryWord, textWord) => {
  if (textWord.includes(queryWord)) return true;
  const limit = allowedTypos(queryWord);
  if (!limit) return false;
  // Compare with the whole word, and with its start so half-typed words match.
  const lengths = [textWord.length];
  for (let n = queryWord.length - 1; n <= queryWord.length + 1; n++) {
    if (n < textWord.length) lengths.push(n);
  }
  return lengths.some(
    (n) => Math.abs(n - queryWord.length) <= limit && editDistance(queryWord, textWord.slice(0, n)) <= limit,
  );
};

/** True when `text` contains `query`, allowing small spelling mistakes. */
export function fuzzyIncludes(text, query) {
  const haystack = normalize(text);
  const needle = normalize(query);
  if (haystack.includes(needle)) return true;
  const textWords = splitWords(haystack);
  const queryWords = splitWords(needle);
  return queryWords.length > 0 && queryWords.every((q) => textWords.some((t) => wordMatches(q, t)));
}

/**
 * Matcher for nested lists (category > items). `texts` is every searchable
 * string: spelling tolerance is used only if none of them matches exactly.
 */
export function createMatcher(texts, query) {
  const needle = normalize(query);
  const exact = (text) => normalize(text).includes(needle);
  if (texts.some(exact) || !splitWords(needle).some(allowedTypos)) return exact;
  return (text) => fuzzyIncludes(text, needle);
}

/**
 * Array.filter for search boxes. `predicate(item, has)` calls `has(text)` for
 * each field that should match the query.
 */
export function smartFilter(list, query, predicate) {
  const needle = normalize(query);
  const exact = list.filter((item) => predicate(item, (text) => normalize(text).includes(needle)));
  if (exact.length > 0 || !splitWords(needle).some(allowedTypos)) return exact;
  return list.filter((item) => predicate(item, (text) => fuzzyIncludes(text, needle)));
}
