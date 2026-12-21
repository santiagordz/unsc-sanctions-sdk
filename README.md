# unsc-sanctions-sdk

[![CI](https://github.com/santiagordz/unsc-sanctions-sdk/actions/workflows/ci.yml/badge.svg)](https://github.com/santiagordz/unsc-sanctions-sdk/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/unsc-sanctions-sdk.svg)](https://www.npmjs.com/package/unsc-sanctions-sdk)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node.js >= 20](https://img.shields.io/badge/node-%3E%3D20-brightgreen.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6.svg)](https://www.typescriptlang.org/)

A fully typed **TypeScript SDK** for the [United Nations Security Council (UNSC) Consolidated Sanctions List](https://main.un.org/securitycouncil/en/content/un-sc-consolidated-list). It downloads and parses the official Consolidated List XML, keeps it cached in memory, and screens names against every listed individual and entity with Unicode-aware fuzzy matching.

One dependency ([cheerio](https://cheerio.js.org/)) and Node 20+ built-in `fetch`. Works with **npm, pnpm, yarn and bun**.

> **Unofficial project.** This SDK is not affiliated with, endorsed by, or supported by the United Nations or the Security Council. See [Disclaimer](#disclaimer).

## Features

- 📥 Downloads the official XML (`https://scsanctions.un.org/resources/xml/{lang}/consolidated.xml`) in all six published languages: `en`, `ar`, `ch` (Chinese), `fr`, `ru`, `sp` (Spanish).
- 🧩 Complete, typed parsing of every field in `<INDIVIDUAL>` and `<ENTITY>`: names 1–4, original-script name, titles, designations, nationalities, aliases (with quality), addresses, dates and places of birth, identity documents, update/review dates and INTERPOL links.
- 🔎 `search()` screening with diacritic-insensitive fuzzy matching across primary names, aliases and original-script names, returning a 0–100 score and the name that matched.
- 🗂️ Filters: `type`, `committee` / `unListType`, `referenceNumber`, `nationality`, `country`, `documentNumber`, `listedAfter`, `listedBefore`, `minScore`, `limit`.
- ⚡ In-memory caching with configurable TTL and `ETag` / `If-None-Match` revalidation (`304 Not Modified`).
- 📴 Offline helpers: `parseConsolidatedXml()` and `searchConsolidatedList()` work on XML you already have.
- 📦 ESM, strict TypeScript, bundled `.d.ts` declarations and source maps.

## Installation

### From npm

```bash
npm install unsc-sanctions-sdk
pnpm add unsc-sanctions-sdk
yarn add unsc-sanctions-sdk
bun add unsc-sanctions-sdk
```

### Directly from GitHub

The compiled `dist/` is committed, so installing straight from this repository works without running any build scripts (recent npm, pnpm and bun versions block dependency build scripts by default):

```bash
npm install github:santiagordz/unsc-sanctions-sdk
pnpm add github:santiagordz/unsc-sanctions-sdk
yarn add github:santiagordz/unsc-sanctions-sdk
bun add github:santiagordz/unsc-sanctions-sdk
```

Requires Node.js 20 or newer (or a current Bun runtime).

## Quick start

```ts
import { UNSCSanctionsClient } from "unsc-sanctions-sdk";

const client = new UNSCSanctionsClient();

// Fuzzy name screening (default minScore: 80)
const result = await client.search({ name: "Dawood Ibrahim" });
for (const m of result.matches) {
  console.log(m.score, m.referenceNumber, m.name, m.type, m.unListType);
}
// 99 QDi.135 DAWOOD IBRAHIM KASKAR Individual Al-Qaida
// ...

// Look up a record by its permanent reference number
const record = await client.getByReferenceNumber("QDi.135");
```

See [`examples/basic-screening.ts`](./examples/basic-screening.ts) for a runnable example (`npm run example`).

## Data source

The canonical source is the official UNSC Consolidated List XML, linked from the [Security Council Consolidated List page](https://main.un.org/securitycouncil/en/content/un-sc-consolidated-list):

| Resource | URL |
| --- | --- |
| XML, ordered by permanent reference number | `https://scsanctions.un.org/resources/xml/en/consolidated.xml` |
| XML, alphabetical order | `https://scsanctions.un.org/resources/xml/en/name/consolidated.xml` |
| HTML / PDF, alphabetical order | `https://scsanctions.un.org/consolidated` |
| HTML / PDF, by permanent reference number | `https://scsanctions.un.org/r` |
| Official search web app | `https://search.sanctions.un.org` |

Notes from live checks (2026-12-21):

- The XML URLs respond with a `302` redirect to the UN's Azure Blob Storage, which serves `application/xml` with `ETag` and `Last-Modified` headers and honours `If-None-Match` (`304`). No special `User-Agent` is required. `HEAD` requests return 404, so the SDK always uses `GET`.
- Languages: `en`, `ar`, `ch`, `fr`, `ru` and `sp` work. `zh`, `cn` and `es` return `404 Unsupported regime, language, or route.`
- The English file is about 2.2 MB and contains 733 individuals and 275 entities across 14 sanctions regimes (`dateGenerated="2026-12-20T00:00:00.927Z"`).
- The official search app at `search.sanctions.un.org` is a JavaScript front end whose backend (`POST https://scsanctions.un.org/unsolsearch/search`) is undocumented and expects a subscription-key header embedded in the app. This SDK therefore screens locally against the official XML instead of calling that endpoint.

## API reference

### `new UNSCSanctionsClient(options?)`

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `baseUrl` | `string` | `"https://scsanctions.un.org"` | Base URL of the UN sanctions file service. |
| `language` | `UnscLanguage` | `"en"` | `"en" \| "ar" \| "ch" \| "fr" \| "ru" \| "sp"` (case-insensitive). |
| `userAgent` | `string` | `"unsc-sanctions-sdk/0.1.0"` | `User-Agent` header. |
| `cacheTtlMs` | `number` | `3600000` (1 hour) | How long a downloaded list is served from memory before revalidating. `0` revalidates on every call. |
| `fetch` | `typeof fetch` | global `fetch` | Custom fetch implementation. |

### Client methods

| Method | Returns | Description |
| --- | --- | --- |
| `getList({ forceRefresh? })` | `Promise<UnscConsolidatedList>` | Parsed list. Served from cache while fresh; after the TTL it is revalidated with `If-None-Match` and a `304` reuses the cached copy. `forceRefresh: true` downloads unconditionally. |
| `getRawXml({ language?, forceRefresh? })` | `Promise<string>` | Raw XML, optionally in another language. |
| `getMetadata()` | `Promise<UnscListMetadata>` | `dateGenerated`, counts, `committees`, `language`, `etag`, `lastModified`. |
| `getIndividuals()` | `Promise<UnscIndividual[]>` | All listed individuals. |
| `getEntities()` | `Promise<UnscEntity[]>` | All listed entities. |
| `getByReferenceNumber(ref)` | `Promise<UnscRecord \| null>` | Lookup by permanent reference number, case-insensitive (e.g. `"QDi.135"`). |
| `getByDataId(dataId)` | `Promise<UnscRecord \| null>` | Lookup by UN `DATAID` (string or number). |
| `getCommittees()` | `Promise<string[]>` | Distinct `UN_LIST_TYPE` values, sorted. |
| `getNationalities()` | `Promise<string[]>` | Distinct nationalities of individuals, sorted. |
| `search(params?)` | `Promise<UnscSearchResponse>` | Screens the list (see below). |
| `clearCache()` | `void` | Drops all cached lists. |

### `search(params?)`

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | `string` | Name to screen. Compared with the primary name, every alias and the original-script name. |
| `type` | `"Individual" \| "Entity"` | Case-insensitive. |
| `committee` / `unListType` | `string` | Sanctions regime, case-insensitive exact match (`Al-Qaida`, `CAR`, `DPRK`, `DRC`, `GB`, `Haiti`, `Iran`, `Iraq`, `Libya`, `Somalia`, `SouthSudan`, `Sudan`, `Taliban`, `Yemen`). |
| `referenceNumber` | `string` | Case-insensitive exact match. |
| `nationality` | `string` | Case-insensitive substring match on individual nationalities. |
| `country` | `string` | Case-insensitive substring match on address countries, nationalities, places of birth and document issuing countries. |
| `documentNumber` | `string` | Substring match on identity document numbers, ignoring case, spaces and punctuation. |
| `listedAfter` / `listedBefore` | `string` | `YYYY-MM-DD`, inclusive. |
| `minScore` | `number` | 0–100. Only used when `name` is given. **Default `80`.** |
| `limit` | `number` | Maximum number of matches to return. |

Returns `{ count, total, matches, metadata }`, where `count` is the number of matches after `limit` and `total` is the number before it. Each match has:

```ts
interface UnscSearchMatch {
  type: "Individual" | "Entity";
  dataId: string;
  referenceNumber: string;
  name: string;            // full individual name or entity name
  unListType: string;      // sanctions regime / committee
  listedOn: string;
  score: number | null;    // 0–100, or null when no `name` was given
  matchedName: string | null;
  matchedOn: "name" | "alias" | "originalScript" | null;
  record: UnscRecord;      // the full parsed record
}
```

Matching rules:

- Names are normalized with Unicode NFKD, diacritics and Arabic vowel marks removed, lower-cased, and punctuation replaced by spaces.
- The score combines token-level similarity (Jaro-Winkler and Levenshtein) with whole-string similarity. Identical normalized names score `100`; a query fully contained in a longer name (e.g. `"Dawood Ibrahim"` vs `"DAWOOD IBRAHIM KASKAR"`, or a reordered name) scores at least `95`; typos still score well.
- A record's score is the best score among its primary name, aliases and original-script name.
- With `name`, matches are sorted by descending score (ties by reference number). Without `name`, matches keep list order and have `score: null`.

### Offline helpers

```ts
import { readFile } from "node:fs/promises";
import { parseConsolidatedXml, searchConsolidatedList } from "unsc-sanctions-sdk";

const list = parseConsolidatedXml(await readFile("consolidated.xml", "utf8"));
console.log(list.metadata.dateGenerated, list.individuals.length, list.entities.length);

const hits = searchConsolidatedList(list, { name: "Lashkar e Taiba", type: "Entity", minScore: 85 });
```

Also exported: `nameSimilarity(a, b)`, `normalizeName(s)`, `normalizeIdentifier(s)`, `consolidatedXmlUrl(baseUrl?, language?)`, `UNSC_LANGUAGES`, `UNSC_BASE_URL`, `DEFAULT_CACHE_TTL_MS`, `DEFAULT_MIN_SCORE`.

### Record types

```ts
interface UnscIndividual {
  type: "Individual";
  dataId: string;
  versionNum: string;
  unListType: string;
  referenceNumber: string;
  listedOn: string;          // usually YYYY-MM-DD; a few records use YYYY-MM-DD-HH:MM
  listedOnDate: string;      // first 10 chars of listedOn
  firstName: string;
  secondName?: string;
  thirdName?: string;
  fourthName?: string;
  fullName: string;
  nameOriginalScript?: string;
  gender?: string;
  comments?: string;
  hasInterpolLink: boolean;
  interpolLink?: string;
  titles: string[];
  designations: string[];
  nationalities: string[];
  listTypes: string[];
  lastDayUpdated: string[];
  lastReviewedOn: string[];
  aliases: UnscAlias[];      // { quality: "Good" | "Low" | null, name, note?, dateOfBirth?, cityOfBirth?, countryOfBirth? }
  addresses: UnscAddress[];  // { street?, city?, stateProvince?, zipCode?, country?, note? }
  datesOfBirth: UnscDateOfBirth[]; // { typeOfDate: "EXACT" | "APPROXIMATELY" | "BETWEEN" | null, date?, year?, fromYear?, toYear?, note? }
  placesOfBirth: UnscPlace[];
  documents: UnscDocument[]; // { typeOfDocument?, typeOfDocument2?, number?, issuingCountry?, dateOfIssue?, dateOfExpiry?, cityOfIssue?, countryOfIssue?, note? }
  sortKey: string | null;
  sortKeyLastMod: string | null;
}

interface UnscEntity {
  type: "Entity";
  dataId: string;
  versionNum: string;
  unListType: string;
  referenceNumber: string;
  listedOn: string;
  listedOnDate: string;
  name: string;              // FIRST_NAME in the XML
  nameOriginalScript?: string;
  comments?: string;
  hasInterpolLink: boolean;
  interpolLink?: string;
  listTypes: string[];
  lastDayUpdated: string[];
  lastReviewedOn: string[];
  aliases: UnscAlias[];      // quality "a.k.a." | "f.k.a."
  addresses: UnscAddress[];
  sortKey: string | null;
  sortKeyLastMod: string | null;
}
```

Empty placeholder elements in the feed (e.g. `<INDIVIDUAL_ALIAS><QUALITY /><ALIAS_NAME /></INDIVIDUAL_ALIAS>`, empty `<INDIVIDUAL_DOCUMENT />`, empty addresses and places of birth) are omitted from the parsed output.

### Errors

| Class | When |
| --- | --- |
| `UNSCError` | Base class. Also thrown for network failures and for responses that are not a `<CONSOLIDATED_LIST>` document. |
| `UNSCHTTPError` | The server returned a non-2xx status. Has `status` and `url`. |
| `UNSCValidationError` | Invalid option or search parameter. Has `param` and `value`. |

All are real `Error` subclasses with the matching `.name`.

## Development

```bash
git clone https://github.com/santiagordz/unsc-sanctions-sdk.git
cd unsc-sanctions-sdk
npm install

npm run typecheck    # strict TypeScript checks (src + examples)
npm run build        # emits dist/ with .d.ts, declaration maps and source maps
npm test             # unit tests against a saved XML fixture (no network)
npm run check        # typecheck + unit tests
npm run test:live    # optional integration test against the live UN feed
npm run example      # runs examples/basic-screening.ts
```

## Disclaimer

- This is an **unofficial** open-source library. It is not affiliated with, endorsed by, or supported by the United Nations or the Security Council.
- It relies on the official XML published by the UN, whose format may change without notice.
- Results are provided as-is, for informational purposes, and are **not** a substitute for official compliance screening or legal advice. Always verify against the [official UNSC Consolidated List](https://main.un.org/securitycouncil/en/content/un-sc-consolidated-list).
- Please be considerate with request volume against the UN servers; the built-in cache and ETag revalidation help with this.

The sanctions data is published by the United Nations; this repository's code is MIT licensed.

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](./CONTRIBUTING.md) and the [Code of Conduct](./CODE_OF_CONDUCT.md). For security issues, see [SECURITY.md](./SECURITY.md).

## License

[MIT](./LICENSE) © 2026 Santiago Rodriguez
