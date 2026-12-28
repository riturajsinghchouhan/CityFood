// Spell correction for search endpoints: if a search returns nothing, fix the
// spelling using words already stored in the database and run it once more.

const CACHE_MS = 5 * 60 * 1000;
const cache = new Map();

const splitWords = (value) =>
    String(value ?? '').toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);

// Short words and anything with digits (ids, phone numbers) are never changed.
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

// Closest known word; whole words win over the start of a longer word.
const closestWord = (word, vocabulary) => {
    const limit = allowedTypos(word);
    if (!limit) return null;
    let best = null;
    let bestScore = Infinity;
    for (const candidate of vocabulary) {
        if (candidate.length < word.length - limit) continue;
        let text = candidate;
        let distance = editDistance(word, candidate);
        let partial = 0;
        if (distance > limit && candidate.length > word.length) {
            text = candidate.slice(0, word.length);
            distance = editDistance(word, text);
            partial = 0.5;
        }
        if (distance > limit) continue;
        const score =
            distance + partial + (candidate[0] === word[0] ? 0 : 0.3) + Math.abs(candidate.length - word.length) * 0.01;
        if (score < bestScore) {
            best = text;
            bestScore = score;
        }
    }
    return best;
};

/** Returns the corrected query, or null when there is nothing to correct. */
export const correctQuery = (query, vocabulary) => {
    let changed = false;
    const words = splitWords(query).map((word) => {
        if (vocabulary.some((known) => known.includes(word))) return word;
        const fixed = closestWord(word, vocabulary);
        if (!fixed || fixed === word) return word;
        changed = true;
        return fixed;
    });
    return changed ? words.join(' ') : null;
};

// sources: [Model, 'field', filter?]
const loadWords = async ([Model, field, filter = {}]) => {
    const key = `${Model.modelName}:${field}:${JSON.stringify(filter)}`;
    const hit = cache.get(key);
    if (hit && hit.expires > Date.now()) return hit.words;
    const values = await Model.distinct(field, filter);
    const words = [...new Set(values.flatMap(splitWords))];
    cache.set(key, { words, expires: Date.now() + CACHE_MS });
    return words;
};

// Empty means: the result has at least one list and every list is empty.
const isEmptyResult = (result) => {
    const lists = [];
    const collect = (value, depth) => {
        if (Array.isArray(value)) lists.push(value);
        else if (value && Object.getPrototypeOf(value) === Object.prototype && depth < 3) {
            Object.values(value).forEach((child) => collect(child, depth + 1));
        }
    };
    collect(result, 0);
    return lists.length > 0 && lists.every((list) => list.length === 0);
};

/**
 * Wraps a list/search function.
 * getSources(...args) returns the fields whose words are valid spellings.
 * argIndex/key say where the search text is; key null means the argument itself.
 */
export const withSpellCorrection = (search, getSources, { argIndex = 0, key = 'search', onCorrected } = {}) =>
    async (...args) => {
        const result = await search(...args);
        const holder = args[argIndex];
        const term = String((key ? holder?.[key] : holder) ?? '').trim();
        if (!term || !isEmptyResult(result)) return result;

        try {
            const lists = await Promise.all(getSources(...args).map(loadWords));
            const corrected = correctQuery(term, [...new Set(lists.flat())]);
            if (!corrected) return result;

            const retryArgs = [...args];
            retryArgs[argIndex] = key ? { ...holder, [key]: corrected } : corrected;
            const retried = await search(...retryArgs);
            if (isEmptyResult(retried)) return result;
            onCorrected?.(retried, corrected);
            return retried;
        } catch (err) {
            console.warn('[SpellCorrect] skipped:', err.message);
            return result;
        }
    };
