# Work offline

Use this when you already have Consolidated List XML and do not want the client to download it again.

## Parse XML you already have

```ts
import { readFile } from "node:fs/promises";
import { parseConsolidatedXml, searchConsolidatedList } from "unsc-sanctions-sdk";

const xml = await readFile("consolidated.xml", "utf8");
const list = parseConsolidatedXml(xml);
const hits = searchConsolidatedList(list, { documentNumber: "A-333602" });

console.log(hits.matches.map((m) => m.referenceNumber + " " + m.name).join(", "));
```

Against the repository fixture (`tests/fixtures/consolidated_sample.xml`), this prints:

```text
QDi.135 DAWOOD IBRAHIM KASKAR
```

`parseConsolidatedXml` and `searchConsolidatedList` are synchronous and do not use the network.

## Download once, reuse the XML

```ts
import { UNSCSanctionsClient, parseConsolidatedXml, searchConsolidatedList } from "unsc-sanctions-sdk";

const client = new UNSCSanctionsClient();
const xml = await client.getRawXml();
const list = parseConsolidatedXml(xml);
const hits = searchConsolidatedList(list, { name: "Dawood Ibrahim", limit: 1 });
```

## Related

- [parseConsolidatedXml](../reference/parser.md)
- [searchConsolidatedList](../reference/search.md)
