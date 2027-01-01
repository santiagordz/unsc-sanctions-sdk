/**
 * unsc-sanctions-sdk – deterministic screening / search engine.
 */
import type { UnscConsolidatedList, UnscSearchParams, UnscSearchResponse } from "./types.js";
/** Default `minScore` applied when a `name` is given. */
export declare const DEFAULT_MIN_SCORE = 80;
/**
 * Maximum accepted length for name inputs to `nameSimilarity` / search.
 * 512 characters covers real UNSC person and entity names (typically under 200)
 * while rejecting pathological strings that make Levenshtein O(n·m) hang.
 */
export declare const MAX_NAME_LENGTH = 512;
/**
 * Normalizes a name for comparison: Unicode NFKD, removes diacritics and
 * Arabic/Hebrew vowel marks, lower-cases, strips parenthetical segments, and
 * turns remaining punctuation into spaces.
 *
 * Parentheses are removed on **both** query and candidate so a listed form like
 * `ABZAR … CO. (BK CO.)` and a query typed as `ABZAR CO.)` / `ABZAR CO.` /
 * `ABZAR CO` tokenize the same way — loose `.` / `)` never change the score by
 * themselves, and `(BK CO.)` does not inject an extra `bk` content token only
 * on the candidate side.
 */
export declare function normalizeName(input: string): string;
/** Normalizes an identifier (document number) by keeping only letters and digits. */
export declare function normalizeIdentifier(input: string): string;
/**
 * Computes a similarity score, 0–100, between a query name and a candidate name.
 * Both inputs are normalized internally.
 *
 * Design:
 * - Particle compounds are joined before alignment (`abu bakr` ↔ `abubakar`).
 * - Align tokens 1:1; boost-grade pairs are exact or documented transliteration
 *   canonical equality. Original-form 1-edit (tokens longer than 5 letters) is a
 *   weaker coverage match only.
 * - Score = quality × harmonicMean(queryCoverage, candidateCoverage) over content tokens.
 * - Particles and corporate suffixes (CO/LTD/LLC/…) do not dilute coverage.
 * - Product rule: after normalize + dropping non-content tokens, a single-token query
 *   never scores above 79 — including exact equality with a one-word listed name/alias.
 * - Containment boost (≥95) requires full boost-grade query coverage and candidate
 *   boost coverage via endpoints or ≥ 2/3 of content tokens.
 */
export declare function nameSimilarity(query: string, candidate: string): number;
/**
 * Searches a parsed Consolidated List. Pure and synchronous, suitable for
 * offline screening of a previously downloaded list.
 *
 * - With `name`: every record passing the filters is scored 0–100 against its
 *   primary name, aliases and original-script name; records scoring at least
 *   `minScore` (default 80) are returned, best score first.
 * - Without `name`: records passing the filters are returned in list order
 *   with `score: null`.
 *
 * @throws {UNSCValidationError} for invalid parameters.
 */
export declare function searchConsolidatedList(list: UnscConsolidatedList, params?: UnscSearchParams): UnscSearchResponse;
//# sourceMappingURL=search.d.ts.map