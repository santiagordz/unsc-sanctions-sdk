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
export const TRANSLITERATION_SYNONYM_GROUPS = [
    ["muhammad", "mohammed", "mohamed", "mohammad", "muhammed", "mohamad"],
    ["osama", "usama"],
    ["hussein", "husain", "hussain", "husein"],
    ["gaddafi", "qadhafi", "qaddafi", "kadhafi", "gadhafi", "khadafi", "khadafy"],
    // Abdul / Abdel / Abd (as in Abd al-…)
    ["abd", "abdul", "abdel", "abdoul"],
    ["ibrahim", "ebrahim", "ibraheem"],
    ["ahmad", "ahmed"],
    ["hasan", "hassan"],
    // Laden / Ladin (both length 5 — too short for original-form 1-edit tolerance)
    ["laden", "ladin"],
    // Bakr / Bakar and joined Abu Bakr forms
    ["bakr", "bakar", "baker"],
    ["abubakr", "abubakar", "abubaker", "aboubakr", "aboubaker"],
    // Yusuf / Yousef family (rewrites alone yield iusuf vs iusef)
    ["yusuf", "yousef", "youssef", "yusef", "yousuf", "yosef"],
    // Said / Saeed / Sayed family
    ["said", "saeed", "sayed", "sayyid", "sayeed", "syed", "saied"],
    // Other live-list vowel variants that diverge after digraph rewrites
    ["yunus", "younis", "younes", "yonis", "yunes"],
    ["ayman", "aiman", "aymen"],
    ["usman", "osman", "othman", "uthman", "ousman"],
    ["suleiman", "sulayman", "sulaiman", "sleiman"],
    ["ismail", "ismael", "ishmael"],
    ["salim", "saleem", "seleem"],
    ["tariq", "tareq", "tarek"],
    ["yahya", "yehya", "yahia"],
    ["musa", "moussa", "moosa"],
    ["dawud", "dawood", "daoud", "daud"],
    ["maryam", "mariam", "maryem"],
    ["khalid", "khaled"],
    ["qasim", "kasim", "cassim"],
    // Common list typos that are one edit only after digraph rewrites
    ["ntaganda", "taganda"],
    ["nureldine", "nourredine", "nourreldine", "noureddine"],
];
/**
 * Ordered digraph / letter rewrites (longest patterns first).
 * Applied after synonym lookup on the raw token; synonym lookup runs again after.
 */
export const TRANSLITERATION_REWRITE_RULES = [
    { pattern: /ph/g, replacement: "f", note: "ph → f" },
    { pattern: /gh/g, replacement: "g", note: "gh → g (with g/q/k family)" },
    { pattern: /kh/g, replacement: "k", note: "kh → k (with g/q/k family)" },
    { pattern: /dh/g, replacement: "d", note: "dh → d (with d/th/z family)" },
    { pattern: /th/g, replacement: "d", note: "th → d (Arabic ث/ذ family, shared bucket with dh/d)" },
    { pattern: /ou/g, replacement: "u", note: "ou → u" },
    { pattern: /ee/g, replacement: "i", note: "ee → i" },
    { pattern: /ei/g, replacement: "ai", note: "ei → ai" },
    { pattern: /ay/g, replacement: "ai", note: "ay → ai" },
    { pattern: /yy/g, replacement: "y", note: "yy → y" },
    // Digraph vowels before single-letter passes.
    { pattern: /q/g, replacement: "g", note: "q → g (g/q/k family)" },
    { pattern: /k/g, replacement: "g", note: "k → g (g/q/k family)" },
    { pattern: /z/g, replacement: "d", note: "z → d (dh/d/th/z family)" },
    { pattern: /j/g, replacement: "i", note: "j → i where applicable" },
    { pattern: /y/g, replacement: "i", note: "y → i where applicable" },
    { pattern: /o/g, replacement: "u", note: "o → u" },
    { pattern: /(.)\1+/g, replacement: "$1", note: "collapse double letters" },
];
const SYNONYM_TO_CANONICAL = (() => {
    const map = new Map();
    for (const group of TRANSLITERATION_SYNONYM_GROUPS) {
        const canonical = group[0];
        for (const form of group)
            map.set(form, canonical);
    }
    return map;
})();
function applyRewriteRules(token) {
    let out = token;
    for (const rule of TRANSLITERATION_REWRITE_RULES) {
        out = out.replace(rule.pattern, rule.replacement);
    }
    return out;
}
/**
 * Canonicalize one already-lowercased name token for transliteration-tolerant matching.
 * Synonym lookup runs before and after digraph rewrites so both raw aliases
 * (`qadhafi`) and rewritten forms (`gadafi`) land on the same key.
 */
export function canonicalizeNameToken(token) {
    if (!token)
        return token;
    const afterSynonym = SYNONYM_TO_CANONICAL.get(token) ?? token;
    const rewritten = applyRewriteRules(afterSynonym);
    return SYNONYM_TO_CANONICAL.get(rewritten) ?? rewritten;
}
//# sourceMappingURL=transliteration.js.map