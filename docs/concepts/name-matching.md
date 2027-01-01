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
- Otherwise the function takes the harmonic mean of forward and backward token coverage, and only admits whole-string (Jaro-Winkler / Levenshtein) similarity gated by the weaker coverage direction. That keeps a shared given name from scoring like a full two-token match. Query tokens of length 4 or more that are prefixes of a longer candidate token get a boost. There are also whole-token containment and “all query tokens present” boosts when every query token is long enough.
- Non-exact paths return at most `99`.

Against the built package, `nameSimilarity("Dawood Ibrahim", "DAWOOD IBRAHIM KASKAR")` returns at least `95` via the containment boost when every query token is long enough to be a meaningful name part. Short single-token queries (under 4 characters) only match via exact full-string equality, so stopwords and tiny fuzzy hits do not clear the default `minScore`.

## How search applies the score

For each record that passes filters, search scores the primary name, every alias name, and `nameOriginalScript` when present. The highest score wins. Records below `minScore` (default `80`) are dropped. Remaining matches sort by descending score, then `referenceNumber`.

Without `name`, no similarity runs and each match has `score: null`.

## Related

- [Screen a name](../guides/screen-a-name.md)
- [search reference](../reference/search.md)
