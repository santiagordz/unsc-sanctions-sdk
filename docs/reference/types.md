# Types

Exports from `src/types.ts`.

## `UnscLanguage`

```ts
type UnscLanguage = "en" | "ar" | "ch" | "fr" | "ru" | "sp"
```

## `UnscRecordType`

```ts
type UnscRecordType = "Individual" | "Entity"
```

## `UnscAliasQuality`

```ts
type UnscAliasQuality = "Good" | "Low" | "a.k.a." | "f.k.a." | (string & {})
```

Open string union so unexpected UN values still type-check.

## `UnscAlias`

```ts
interface UnscAlias {
  quality: UnscAliasQuality | null;
  name: string;
  note?: string;
  dateOfBirth?: string;
  cityOfBirth?: string;
  countryOfBirth?: string;
}
```

Individuals commonly use `Good` / `Low`. Entities commonly use `a.k.a.` / `f.k.a.`. `quality` is `null` when the UN left it blank.

## `UnscAddress`

```ts
interface UnscAddress {
  street?: string;
  city?: string;
  stateProvince?: string;
  zipCode?: string;
  country?: string;
  note?: string;
}
```

## `UnscPlace`

```ts
interface UnscPlace {
  street?: string;
  city?: string;
  stateProvince?: string;
  zipCode?: string;
  country?: string;
  note?: string;
}
```

Used for places of birth.

## `UnscDateOfBirthType`

```ts
type UnscDateOfBirthType = "EXACT" | "APPROXIMATELY" | "BETWEEN" | (string & {})
```

## `UnscDateOfBirth`

```ts
interface UnscDateOfBirth {
  typeOfDate: UnscDateOfBirthType | null;
  date?: string;
  year?: string;
  fromYear?: string;
  toYear?: string;
  note?: string;
}
```

## `UnscDocument`

```ts
interface UnscDocument {
  typeOfDocument?: string;
  typeOfDocument2?: string;
  number?: string;
  issuingCountry?: string;
  dateOfIssue?: string;
  dateOfExpiry?: string;
  cityOfIssue?: string;
  countryOfIssue?: string;
  note?: string;
}
```

## Shared record fields

Both `UnscIndividual` and `UnscEntity` include:

```ts
type: UnscRecordType;
dataId: string;
versionNum: string;
unListType: string;
referenceNumber: string;
listedOn: string;
listedOnDate: string;
nameOriginalScript?: string;
comments?: string;
hasInterpolLink: boolean;
interpolLink?: string;
listTypes: string[];
lastDayUpdated: string[];
lastReviewedOn: string[];
aliases: UnscAlias[];
addresses: UnscAddress[];
sortKey: string | null;
sortKeyLastMod: string | null;
```

`listedOnDate` is `listedOn.slice(0, 10)`.

## `UnscIndividual`

```ts
interface UnscIndividual {
  type: "Individual";
  // shared fields above, plus:
  firstName: string;
  secondName?: string;
  thirdName?: string;
  fourthName?: string;
  fullName: string;
  gender?: string;
  titles: string[];
  designations: string[];
  nationalities: string[];
  datesOfBirth: UnscDateOfBirth[];
  placesOfBirth: UnscPlace[];
  documents: UnscDocument[];
}
```

`fullName` joins the present name parts with single spaces.

## `UnscEntity`

```ts
interface UnscEntity {
  type: "Entity";
  // shared fields above, plus:
  name: string;
}
```

`name` comes from XML `FIRST_NAME`.

## `UnscRecord`

```ts
type UnscRecord = UnscIndividual | UnscEntity
```

## `UnscListMetadata`

```ts
interface UnscListMetadata {
  dateGenerated: string;
  individualCount: number;
  entityCount: number;
  committees: string[];
  language?: UnscLanguage;
  etag?: string;
  lastModified?: string;
}
```

`language`, `etag`, and `lastModified` are set by the client after download when available. `parseConsolidatedXml` alone does not set them.

## `UnscConsolidatedList`

```ts
interface UnscConsolidatedList {
  metadata: UnscListMetadata;
  individuals: UnscIndividual[];
  entities: UnscEntity[];
}
```

## `UnscSearchParams`

```ts
interface UnscSearchParams {
  name?: string;
  type?: UnscRecordType | string;
  committee?: string;
  unListType?: string;
  referenceNumber?: string;
  nationality?: string;
  country?: string;
  documentNumber?: string;
  listedAfter?: string;
  listedBefore?: string;
  minScore?: number;
  limit?: number;
}
```

See [searchConsolidatedList](./search.md#searchconsolidatedlist) for matching rules and validation.

## `UnscMatchedField`

```ts
type UnscMatchedField = "name" | "alias" | "originalScript"
```

## `UnscSearchMatch`

```ts
interface UnscSearchMatch {
  type: UnscRecordType;
  dataId: string;
  referenceNumber: string;
  name: string;
  unListType: string;
  listedOn: string;
  score: number | null;
  matchedName: string | null;
  matchedOn: UnscMatchedField | null;
  record: UnscRecord;
}
```

`name` is the individual `fullName` or entity `name`. `score` / `matchedName` / `matchedOn` are `null` for filter-only searches.

## `UnscSearchResponse`

```ts
interface UnscSearchResponse {
  count: number;
  total: number;
  matches: UnscSearchMatch[];
  metadata: UnscListMetadata;
}
```

`count` is after `limit`. `total` is before `limit`.

## `UNSCSanctionsClientOptions`

```ts
interface UNSCSanctionsClientOptions {
  baseUrl?: string;
  language?: UnscLanguage | string;
  userAgent?: string;
  cacheTtlMs?: number;
  fetch?: typeof fetch;
}
```

Defaults are listed in [Configure the client](../guides/configure-the-client.md). Validation errors are listed under [UNSCSanctionsClient](./client.md#unscsanctionsclient).
