# Search

Exports from `src/search.ts`.

## `DEFAULT_MIN_SCORE`

```ts
const DEFAULT_MIN_SCORE: 80
```

Default minimum similarity when a search includes `name`.

## `MAX_NAME_LENGTH`

```ts
const MAX_NAME_LENGTH: 512
```

Maximum accepted character length for `nameSimilarity` inputs and for `name` in search params. Longer values throw `UNSCValidationError`.

## `normalizeName`

```ts
function normalizeName(input: string): string
```

Normalizes a name for comparison: Unicode NFKD, remove diacritics and Arabic/Hebrew vowel marks, remove Arabic tatweel, lower-case, replace non-letter/non-number runs with spaces, trim, collapse spaces.

| Parameter | Type |
| --- | --- |
| `input` | `string` |

**Returns:** `string`

**Example:** `normalizeName("Forces Démocratiques  Alliées-Armée!")` returns `forces democratiques alliees armee`.

## `normalizeIdentifier`

```ts
function normalizeIdentifier(input: string): string
```

Normalizes an identity document number: Unicode NFKD, lower-case, keep only letters and digits.

| Parameter | Type |
| --- | --- |
| `input` | `string` |

**Returns:** `string`

**Example:** `normalizeIdentifier("A-333602")` returns `a333602`.

## `nameSimilarity`

```ts
function nameSimilarity(query: string, candidate: string): number
```

Similarity score from 0 to 100. Both inputs are normalized internally.

| Parameter | Type |
| --- | --- |
| `query` | `string` |
| `candidate` | `string` |

**Returns:** `number` in `0...100`

**Rules:**

- Empty normalized either side returns `0`.
- Exact normalized equality returns `100`.
- Inputs longer than `MAX_NAME_LENGTH` throw `UNSCValidationError`.
- Short single-content-token queries (normalized length under 4) score `0` against longer names.
- Any single-content-token query scores at most `79`, including exact equality with a one-word listed name/alias (product rule: use a full name for a strong hit).
- Otherwise aligns tokens 1:1 and scores `quality × harmonicMean(queryCoverage, candidateCoverage)` over strong pairwise matches. A containment boost applies when every query token has a strong exclusive alignment. Non-exact results return at most `99`.

**Example:** `nameSimilarity("Dawood Ibrahim", "DAWOOD IBRAHIM KASKAR")` returns at least `95`.

## `searchConsolidatedList`

```ts
function searchConsolidatedList(
  list: UnscConsolidatedList,
  params?: UnscSearchParams
): UnscSearchResponse
```

Synchronous offline search over a parsed list.

| Parameter | Type | Default |
| --- | --- | --- |
| `list` | `UnscConsolidatedList` | required |
| `params` | `UnscSearchParams` | `{}` |

**Returns:** `UnscSearchResponse` where:

- `total` is the match count before `limit`
- `count` is `matches.length` after `limit`
- `metadata` is `list.metadata` by reference

### Parameter behavior

| Field | Matching |
| --- | --- |
| `name` | Fuzzy score against primary name, aliases, and `nameOriginalScript`. Keeps records with score `>= minScore`. |
| `type` | Case-insensitive exact match to `Individual` or `Entity`. |
| `committee` | Case-insensitive exact match on `unListType`. |
| `unListType` | Alias of `committee`. Conflict with a different `committee` throws. |
| `referenceNumber` | Case-insensitive exact match. |
| `nationality` | Individuals only. Case-insensitive substring after name normalization. |
| `country` | Substring match over address countries, nationalities, places of birth, and document `issuingCountry` / `countryOfIssue`. |
| `documentNumber` | Individuals only. Normalized substring match on document `number`. |
| `listedAfter` | Inclusive lower bound on `listedOnDate` (`YYYY-MM-DD`). |
| `listedBefore` | Inclusive upper bound on `listedOnDate` (`YYYY-MM-DD`). |
| `minScore` | Default `80`. Only applied when `name` is present. Range 0-100. |
| `limit` | Positive integer. Truncates `matches` after sorting. |

Empty strings for string filters are treated as omitted.

### Sorting

- With `name`: descending `score`, then `referenceNumber` ascending.
- Without `name`: individuals then entities in list order, each with `score: null`, `matchedName: null`, `matchedOn: null`.

### Throws

`UNSCValidationError` when `params` is not an object or any field fails validation (invalid `type`, empty/whitespace/`null` `name`, `name` longer than `MAX_NAME_LENGTH`, non-string fields, bad dates, bad `minScore` / `limit`, conflicting committee fields, or a `documentNumber` with no alphanumeric characters).
