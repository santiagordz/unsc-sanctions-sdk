# Screen a name

Use this when you have a person or organization name and want scored matches from the Consolidated List.

## Steps

1. Create a client.
2. Call `search` with `name`.
3. Read `score`, `matchedName`, and `matchedOn` on each match.

```ts
import { UNSCSanctionsClient } from "unsc-sanctions-sdk";

const client = new UNSCSanctionsClient();
const result = await client.search({ name: "Lashkar e Taiba", type: "Entity", limit: 3 });

for (const m of result.matches) {
  console.log(m.referenceNumber, m.name, m.score);
}
```

Output of this example, run against the live feed on 2026-12-30:

```text
QDe.118 LASHKAR-E-TAYYIBA 98
QDe.152 JAMAAT-UL-AHRAR (JuA) 87
QDe.132 TEHRIK-E TALIBAN PAKISTAN (TTP) 84
```

## Defaults that matter

- `minScore` defaults to `80` when `name` is set. Raise it to reduce weak hits. Lower it to keep near misses.
- With `name`, matches are sorted by descending score, then by `referenceNumber`.
- The score is the best match among the primary name, aliases, and original-script name.
- A one-word query is never a strong hit (score ≤ 79), even when it equals a listed one-word name exactly. Prefer a full name for screening; lower `minScore` if you still want one-word hits.

## Related

- Matching rules: [Name matching](../concepts/name-matching.md)
- Full parameter list: [searchConsolidatedList](../reference/search.md#searchconsolidatedlist)
