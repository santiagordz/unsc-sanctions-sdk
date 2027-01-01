/**
 * Explicit Latin transliteration equivalences for Arabic (and related) names.
 *
 * Tokens are canonicalized with a documented synonym table plus ordered digraph
 * rewrites, then compared with strict character equality for boost-grade matches.
 * Legitimate spelling variants that are not rewrite-equivalent live in the
 * synonym table (laden/ladin, bakr/bakar, abubakr/abubakar, yusuf/yousef, …).
 * A generic consonant-skeleton fold is intentionally not used (it collapsed
 * unrelated pairs such as omar≈amir).
 */
/** Synonym groups → first entry is the canonical form. */
export declare const TRANSLITERATION_SYNONYM_GROUPS: readonly (readonly string[])[];
/**
 * Ordered digraph / letter rewrites (longest patterns first).
 * Applied after synonym lookup on the raw token; synonym lookup runs again after.
 */
export declare const TRANSLITERATION_REWRITE_RULES: readonly {
    pattern: RegExp;
    replacement: string;
    note: string;
}[];
/**
 * Canonicalize one already-lowercased name token for transliteration-tolerant matching.
 * Synonym lookup runs before and after digraph rewrites so both raw aliases
 * (`qadhafi`) and rewritten forms (`gadafi`) land on the same key.
 */
export declare function canonicalizeNameToken(token: string): string;
//# sourceMappingURL=transliteration.d.ts.map