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
 * Arabic/Hebrew vowel marks, lower-cases, and turns punctuation into spaces.
 */
export declare function normalizeName(input: string): string;
/** Normalizes an identifier (document number) by keeping only letters and digits. */
export declare function normalizeIdentifier(input: string): string;
/**
 * Computes a similarity score, 0–100, between a query name and a candidate name.
 * Both inputs are normalized internally. Exact matches score 100; a query whose
 * tokens all appear in the candidate (e.g. "Dawood Ibrahim" vs
 * "Dawood Ibrahim Kaskar") scores at least 95; typos are tolerated.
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