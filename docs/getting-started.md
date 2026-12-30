# Getting started

This tutorial takes you from an empty project to a first screening result against the live UNSC Consolidated List.

## Prerequisites

- Node.js 20 or newer
- Network access to `https://scsanctions.un.org`

## Install

```bash
npm install unsc-sanctions-sdk
```

## Create a client and screen a name

```ts
import { UNSCSanctionsClient } from "unsc-sanctions-sdk";

const client = new UNSCSanctionsClient();
const result = await client.search({ name: "Dawood Ibrahim" });

console.log(result.total + " matches");
for (const m of result.matches.slice(0, 3)) {
  console.log(m.score, m.referenceNumber, m.name, m.matchedOn);
}
```

A live run against the feed with `dateGenerated` `2026-12-30T00:00:00.870Z` printed:

```text
8 matches
99 QDi.135 DAWOOD IBRAHIM KASKAR name
89 LYi.027 Ibrahim Saeed Salim Jadhran alias
87 IRi.002 DAWOOD AGHA-JANI name
```

Your totals can change when the UN updates the list. The top hit for this query should remain `QDi.135` while that record stays published.

## Inspect list metadata

```ts
const meta = await client.getMetadata();
console.log(meta.dateGenerated, meta.individualCount, meta.entityCount);
```

The same live run reported:

```text
2026-12-30T00:00:00.870Z 733 275
```

## Next steps

- [Screen a name](./guides/screen-a-name.md)
- [Look up records](./guides/look-up-records.md)
- [Work offline](./guides/work-offline.md)
- [API reference](./reference/)
