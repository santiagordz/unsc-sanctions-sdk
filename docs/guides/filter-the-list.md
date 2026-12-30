# Filter the list

Use this when you want records that match fields other than a free-text name, or when you want to narrow a name search.

## Filter-only search

Omit `name`. Matches keep list order and set `score`, `matchedName`, and `matchedOn` to `null`.

```ts
import { UNSCSanctionsClient } from "unsc-sanctions-sdk";

const client = new UNSCSanctionsClient();
const result = await client.search({
  committee: "DPRK",
  type: "Entity",
  limit: 5,
});

console.log(result.total, result.count);
for (const m of result.matches) {
  console.log(m.referenceNumber, m.name, m.score);
}
```

Output of this example, run against the live feed on 2026-12-30:

```text
75 5
KPe.001 KOREA MINING DEVELOPMENT TRADING CORPORATION null
KPe.002 KOREA RYONBONG GENERAL CORPORATION null
KPe.003 TANCHON COMMERCIAL BANK null
KPe.004 NAMCHONGANG TRADING CORPORATION null
KPe.005 HONG KONG ELECTRONICS null
```

## Useful filters

| Parameter | Behavior |
| --- | --- |
| `type` | `"Individual"` or `"Entity"` (case-insensitive) |
| `committee` / `unListType` | Exact match on `UN_LIST_TYPE`, case-insensitive. Do not pass conflicting values. |
| `referenceNumber` | Exact match, case-insensitive |
| `nationality` | Substring match on individual nationalities |
| `country` | Substring match on address countries, nationalities, places of birth, and document issuing countries |
| `documentNumber` | Substring match on document numbers after stripping case, spaces, and punctuation |
| `listedAfter` / `listedBefore` | Inclusive `YYYY-MM-DD` bounds on `listedOnDate` |
| `limit` | Caps returned matches; `total` still reports the pre-limit count |

## Combine with a name

```ts
const result = await client.search({
  name: "Bosco",
  committee: "DRC",
  type: "Individual",
});
```

## Related

- [Screen a name](./screen-a-name.md)
- [UnscSearchParams](../reference/types.md#unscsearchparams)
