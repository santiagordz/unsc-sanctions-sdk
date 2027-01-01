# unsc-sanctions-sdk

Typed TypeScript SDK for the [United Nations Security Council (UNSC) Consolidated Sanctions List](https://main.un.org/securitycouncil/en/content/un-sc-consolidated-list). You download and parse the official XML, cache it in memory, and screen names against listed individuals and entities.

This is an unofficial project. It is not affiliated with, endorsed by, or supported by the United Nations or the Security Council.

## Status and requirements

- Runtime: Node.js 20 or newer (`engines.node` is `>=20`)
- Module format: ESM
- License: [MIT](./LICENSE)

## Installation

```bash
npm install unsc-sanctions-sdk
```

The published package includes compiled `dist/` output. You can also install from GitHub without a local build:

```bash
npm install github:santiagordz/unsc-sanctions-sdk
```

## Minimal example

```ts
import { UNSCSanctionsClient } from "unsc-sanctions-sdk";

const client = new UNSCSanctionsClient();
const result = await client.search({ name: "Dawood Ibrahim", limit: 1 });

for (const m of result.matches) {
  console.log(m.score, m.referenceNumber, m.name, m.type, m.unListType);
}
```

Output from a live run against the official feed (`dateGenerated` `2027-01-01T00:00:07.124Z`):

```text
98 QDi.135 DAWOOD IBRAHIM KASKAR Individual Al-Qaida
```

(`98` is the best alias hit for this query — currently `Dawood Ebrahim`. The primary `DAWOOD IBRAHIM KASKAR` still scores at least `95`.)

## Essential concepts and limits

- The client downloads `https://scsanctions.un.org/resources/xml/{lang}/consolidated.xml` for languages `en`, `ar`, `ch`, `fr`, `ru`, and `sp`. Chinese is `ch`. Spanish is `sp`.
- `search()` scores names from 0 to 100 when you pass `name` (default `minScore` is 80). Filter-only searches return `score: null`.
- **Product rule:** a one-word query (after normalize + dropping articles like `al`/`el` and corporate suffixes like `CO`/`LTD`, counting the words the user wrote before abu-join) is never a strong hit. Scores stay at most **79**, even when the query exactly equals a one-word listed name or alias. `Abu Omar` has two written words so it can clear 80; `Omar`, `Al Omar`, and `ABZAR CO` stay capped. Boost-grade token matches are exact or documented transliteration equality; a single original-form edit on longer tokens is weaker and cannot alone clear 80.
- Results come from the published XML. They are not a substitute for official compliance screening or legal advice. Verify against the [official Consolidated List](https://main.un.org/securitycouncil/en/content/un-sc-consolidated-list).
- List size and contents change when the UN updates the feed. Use `getMetadata()` for the current counts.

## Documentation

- [Getting started](https://github.com/santiagordz/unsc-sanctions-sdk/blob/main/docs/getting-started.md)
- [Guides](https://github.com/santiagordz/unsc-sanctions-sdk/blob/main/docs/guides/)
- [API reference](https://github.com/santiagordz/unsc-sanctions-sdk/blob/main/docs/reference/)
- [Concepts](https://github.com/santiagordz/unsc-sanctions-sdk/blob/main/docs/concepts/)
- [Troubleshooting](https://github.com/santiagordz/unsc-sanctions-sdk/blob/main/docs/troubleshooting.md)
- [Changelog](https://github.com/santiagordz/unsc-sanctions-sdk/blob/main/CHANGELOG.md)
- [Contributing](https://github.com/santiagordz/unsc-sanctions-sdk/blob/main/CONTRIBUTING.md)
- [Security](https://github.com/santiagordz/unsc-sanctions-sdk/blob/main/SECURITY.md)

## Support and license

- Issues: [github.com/santiagordz/unsc-sanctions-sdk/issues](https://github.com/santiagordz/unsc-sanctions-sdk/issues)
- License: [MIT](./LICENSE) © 2026 Santiago Rodriguez
