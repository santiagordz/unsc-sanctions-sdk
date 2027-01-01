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
- Otherwise tokens are aligned 1:1 (greedy exclusive matching). A pair is strong when it is exact, a 1-edit typo with high string similarity, or the same phonetic consonant skeleton with comparable lengths (so `Mohammed`≈`Muhammad`, `Osama`≈`Usama`). Open-ended prefixes are not strong (`Ming`≠`MINING`, `John`≠`JOHNSON`).
- Particles such as `bin` / `al` / `ibn` / `de` may match each other but do not dilute content-token coverage.
- The base score is `quality × harmonicMean(queryCoverage, candidateCoverage)` over content tokens.
- **Product rule:** a single-token query never clears the default `minScore` unless the normalized strings are exact. Screen with a full name for a strong hit (`James` alone stays &lt; 80 even when `James` appears in a listed record).
- Multi-token containment boost (≥ 95) requires every content query token to match, and either ≥ 2/3 of the candidate content tokens matched or the candidate's first and last content tokens matched (keeps first+last recall; blocks `Ibrahim Hassan` inside a longer listed name).
- Short single-token queries (under 4 characters) only match via exact full-string equality.
- Non-exact paths return at most `99` (and at most `79` for non-exact single-token queries).

Against the built package, `nameSimilarity("Dawood Ibrahim", "DAWOOD IBRAHIM KASKAR")` returns at least `95`. `nameSimilarity("John Johnson", "John")` stays below 80. `nameSimilarity("Osama Bin Laden", "Usama Bin Laden")` stays ≥ 95.

## How search applies the score

For each record that passes filters, search scores the primary name, every alias name, and `nameOriginalScript` when present. The highest score wins. Records below `minScore` (default `80`) are dropped. Remaining matches sort by descending score, then `referenceNumber`.

Without `name`, no similarity runs and each match has `score: null`.

## Related

- [Screen a name](../guides/screen-a-name.md)
- [search reference](../reference/search.md)
