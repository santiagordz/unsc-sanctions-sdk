# Client

Exports from `src/client.ts`.

## `UNSC_BASE_URL`

```ts
const UNSC_BASE_URL: "https://scsanctions.un.org"
```

Default base URL of the UN sanctions file service.

## `UNSC_LANGUAGES`

```ts
const UNSC_LANGUAGES: readonly UnscLanguage[]
// ["en", "ar", "ch", "fr", "ru", "sp"]
```

Languages accepted by the client. Chinese is `ch`. Spanish is `sp`.

## `DEFAULT_CACHE_TTL_MS`

```ts
const DEFAULT_CACHE_TTL_MS: number
// 3600000
```

Default in-memory cache lifetime in milliseconds (1 hour).

## `consolidatedXmlUrl`

```ts
function consolidatedXmlUrl(
  baseUrl?: string,
  language?: UnscLanguage | string
): string
```

Builds `{baseUrl}/resources/xml/{language}/consolidated.xml`.

| Parameter | Default | Notes |
| --- | --- | --- |
| `baseUrl` | `UNSC_BASE_URL` | Trailing slashes are stripped. |
| `language` | `"en"` | Normalized with the same rules as the client. |

**Throws:** `UNSCValidationError` if `language` is not a string or not in `UNSC_LANGUAGES`.

**Example result:** `consolidatedXmlUrl()` returns `https://scsanctions.un.org/resources/xml/en/consolidated.xml`.

## `UNSCSanctionsClient`

```ts
class UNSCSanctionsClient {
  readonly baseUrl: string;
  readonly language: UnscLanguage;
  readonly userAgent: string;
  readonly cacheTtlMs: number;

  constructor(options?: UNSCSanctionsClientOptions);

  getList(options?: { forceRefresh?: boolean }): Promise<UnscConsolidatedList>;
  getRawXml(options?: {
    language?: UnscLanguage | string;
    forceRefresh?: boolean;
  }): Promise<string>;
  getMetadata(): Promise<UnscListMetadata>;
  getIndividuals(): Promise<UnscIndividual[]>;
  getEntities(): Promise<UnscEntity[]>;
  getByReferenceNumber(referenceNumber: string): Promise<UnscRecord | null>;
  getByDataId(dataId: string | number): Promise<UnscRecord | null>;
  getCommittees(): Promise<string[]>;
  getNationalities(): Promise<string[]>;
  search(params?: UnscSearchParams): Promise<UnscSearchResponse>;
  clearCache(): void;
}
```

### `constructor(options?)`

| Field | Type | Default |
| --- | --- | --- |
| `options` | `UNSCSanctionsClientOptions` | `{}` |

**Throws:** `UNSCValidationError` when:

- `options` is not an object
- `baseUrl` is set and is not an `http://` or `https://` string
- `language` is unsupported
- `cacheTtlMs` is set and is not a finite number `>= 0`
- `fetch` is set and is not a function

### `getList(options?)`

Returns the parsed list for the client language. Serves the in-memory cache while fresh. After the TTL, revalidates with `If-None-Match` when an ETag is stored. `forceRefresh: true` downloads without conditional headers.

| Field | Type | Default |
| --- | --- | --- |
| `options.forceRefresh` | `boolean` | `false` (only `true` forces refresh) |

**Returns:** `Promise<UnscConsolidatedList>`

**Throws:** `UNSCError` on network failure or non-list XML bodies. `UNSCHTTPError` on non-OK HTTP statuses.

### `getRawXml(options?)`

Returns the raw XML string. Uses the client language by default. A different `language` loads that language’s cache entry (or downloads it).

| Field | Type | Default |
| --- | --- | --- |
| `options.language` | `UnscLanguage \| string` | client `language` |
| `options.forceRefresh` | `boolean` | `false` |

**Returns:** `Promise<string>`

**Throws:** `UNSCValidationError` for unsupported `language`. Same download errors as `getList`.

### `getMetadata()`

**Returns:** `Promise<UnscListMetadata>` (shallow copy of the cached metadata)

### `getIndividuals()`

**Returns:** `Promise<UnscIndividual[]>` (new array copy)

### `getEntities()`

**Returns:** `Promise<UnscEntity[]>` (new array copy)

### `getByReferenceNumber(referenceNumber)`

Case-insensitive lookup across individuals and entities.

| Parameter | Type |
| --- | --- |
| `referenceNumber` | `string` |

**Returns:** `Promise<UnscRecord | null>`

**Throws:** `UNSCValidationError` if `referenceNumber` is not a non-empty string.

### `getByDataId(dataId)`

Exact match on `DATAID` after `String(dataId).trim()`.

| Parameter | Type |
| --- | --- |
| `dataId` | `string \| number` |

**Returns:** `Promise<UnscRecord | null>`

**Throws:** `UNSCValidationError` if `dataId` is not a non-empty string or number.

### `getCommittees()`

**Returns:** `Promise<string[]>` sorted distinct `UN_LIST_TYPE` values.

### `getNationalities()`

**Returns:** `Promise<string[]>` sorted distinct individual nationalities.

### `search(params?)`

Loads the list, then delegates to `searchConsolidatedList`.

| Parameter | Type | Default |
| --- | --- | --- |
| `params` | `UnscSearchParams` | `{}` |

**Returns:** `Promise<UnscSearchResponse>`

**Throws:** `UNSCValidationError` for invalid search params. Download errors from `getList` when the cache must be filled.

### `clearCache()`

Clears cached entries for all languages. Returns `void`.
