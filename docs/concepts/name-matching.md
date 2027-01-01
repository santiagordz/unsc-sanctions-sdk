# Name matching

Screening scores come from `nameSimilarity`, used by `searchConsolidatedList` and `UNSCSanctionsClient.search`.

## Normalization

`normalizeName` prepares both the query and each candidate:

1. Unicode NFKD
2. Strip combining marks, including Arabic and Hebrew vowel marks, and Arabic tatweel
3. Lower-case
4. Replace runs of non-letter and non-number characters with spaces
5. Trim and collapse spaces

Document numbers use `normalizeIdentifier`, which keeps only letters and digits after NFKD and lower-casing.

## Score

`nameSimilarity(query, candidate)` returns an integer from 0 to 100:

- Identical normalized **multi-token** strings score `100`.
- Empty normalized input on either side scores `0`.
- Otherwise tokens are aligned 1:1 (greedy exclusive matching). A pair is strong when it is exact, the same form after documented transliteration canonicalization (`Mohammed`≈`Muhammad`, `Osama`≈`Usama`, `Gaddafi`≈`Qadhafi`, `Hussein`≈`Husain`, `Abdul`≈`Abdel`), or a 1-edit typo on those canonical forms. There is no generic consonant-skeleton fold. Open-ended prefixes are not strong (`Ming`≠`MINING`, `John`≠`JOHNSON`).
- Particles such as `bin` / `al` / `ibn` / `de` may match each other but do not dilute content-token coverage.
- The base score is `quality × harmonicMean(queryCoverage, candidateCoverage)` over content tokens.
- **Product rule:** after normalize + dropping particles, a single-token query never scores above `79` — including exact equality with a one-word listed name/alias (`Hassan`, `John`, `LET`). It can still appear when `minScore` is lowered, but it is never a strong hit. Screen with a full name for a strong match.
- Multi-token containment boost (≥ 95) requires every content query token to match, and boost-grade candidate coverage (≥ 2/3 or first+last). Boost-grade means exact, 1-edit, or near-equal-length phonetic; looser phonetic pairs such as `Hassan`/`Hussain` do not unlock the boost alone.
- Short single-content-token queries (under 4 characters) score `0` unless handled by the one-word cap path after a longer fuzzy attempt is skipped.
- Multi-token non-exact paths return at most `99`.

Against the built package, `nameSimilarity("Dawood Ibrahim", "DAWOOD IBRAHIM KASKAR")` returns at least `95`. `nameSimilarity("Hassan", "Hassan")` returns `79`. `nameSimilarity("Osama Bin Laden", "Usama Bin Laden")` stays ≥ 95. `nameSimilarity("Hassan Ali", "OMAR ALI HUSSAIN")` stays below 80.

## How search applies the score

For each record that passes filters, search scores the primary name, every alias name, and `nameOriginalScript` when present. The highest score wins. Records below `minScore` (default `80`) are dropped. Remaining matches sort by descending score, then `referenceNumber`.

Without `name`, no similarity runs and each match has `score: null`.

## Related

- [Screen a name](../guides/screen-a-name.md)
- [search reference](../reference/search.md)
