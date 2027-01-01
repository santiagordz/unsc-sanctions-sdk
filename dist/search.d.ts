/**
 * unsc-sanctions-sdk – deterministic screening / search engine.
 */
import type { UnscConsolidatedList, UnscSearchParams, UnscSearchResponse } from "./types.js";
export { classifyParentheticalSegment, cleanParentheticalPiece, isMetadataParenthetical, shouldInlineParenthetical, } from "./parentheticals.js";
export type { ParentheticalKind } from "./parentheticals.js";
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
 * Parenthetical *content* from listed names is recovered separately via
 * {@link expandParentheticalNameForms} (outer text + each `(…)` segment as its
 * own candidate). Stripping here keeps loose punctuation like `CO.)` consistent
 * and avoids injecting `(BK CO.)` into a single-string compare.
 */
export declare function normalizeName(input: string): string;
/**
 * Split a listed name into matchable forms:
 * - text with parentheticals removed
 * - text with parentheticals inlined (for mid-name place qualifiers like
 *   `LEADER (HONG KONG) INTERNATIONAL`)
 * - each **trailing** parenthetical segment classified as
 *   {@link classifyParentheticalSegment} `"alias_or_acronym"` (`;`-split,
 *   with `a.k.a.` / `original script` labels stripped)
 *
 * Location/branch notes, country-only trailers, document blurbs and list
 * markers are never promoted to standalone aliases.
 */
export declare function expandParentheticalNameForms(name: string): string[];
/** Normalizes an identifier (document number) by keeping only letters and digits. */
export declare function normalizeIdentifier(input: string): string;
/**
 * Computes a similarity score, 0–100, between a query name and a candidate name.
 * Both inputs are normalized internally.
 *
 * Design:
 * - Parenthetical segments in the candidate are expanded into separate forms
 *   (outer text + each `(…)` piece) and the best score is kept.
 * - Score is the max of abu-joined and unjoined alignments so `Abubakar`↔`Abu Bakr`
 *   still matches while `Omar` still aligns to the `omar` token inside `Abu Omar`.
 * - Align tokens 1:1; boost-grade pairs are exact or documented transliteration
 *   canonical equality. Original-form 1-edit cannot clear 80 alone.
 * - Particles (`abu`/`bin`/`ibn`/…) align and must match when written, but do not
 *   count as content words for the ≤79 cap and do not add quality.
 * - One content word is capped at 79 unless the full query (particles included)
 *   boost-matches a multi-token candidate (`Abu Omar`↔`ABU OMAR`).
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