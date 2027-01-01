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

- Identical normalized strings score `100`.
- Empty normalized input on either side scores `0`.
- Otherwise tokens are aligned 1:1 (greedy exclusive matching). Only strong pairwise matches count (≥ 0.9, with length-ratio and prefix rules so `"johnson"` does not match `"john"`). The score is `quality × harmonicMean(queryCoverage, candidateCoverage)`, so a single shared given name cannot clear the default `minScore` against a longer unrelated query. When every query token has a strong exclusive match, a containment boost (≥ 95) preserves partial listed-name recall.
- Short single-token queries (under 4 characters) only match via exact full-string equality.
- Non-exact paths return at most `99`.

Against the built package, `nameSimilarity("Dawood Ibrahim", "DAWOOD IBRAHIM KASKAR")` returns at least `95` because every query token aligns strongly. `nameSimilarity("John Johnson", "John")` stays below 80 because only half of the query tokens are covered.

## How search applies the score

For each record that passes filters, search scores the primary name, every alias name, and `nameOriginalScript` when present. The highest score wins. Records below `minScore` (default `80`) are dropped. Remaining matches sort by descending score, then `referenceNumber`.

Without `name`, no similarity runs and each match has `score: null`.

## Related

- [Screen a name](../guides/screen-a-name.md)
- [search reference](../reference/search.md)
