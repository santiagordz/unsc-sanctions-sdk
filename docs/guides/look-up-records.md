# Look up records

Use this when you already know a permanent reference number or a UN `DATAID`.

## By reference number

```ts
import { UNSCSanctionsClient } from "unsc-sanctions-sdk";

const client = new UNSCSanctionsClient();
const record = await client.getByReferenceNumber("QDi.135");

if (record?.type === "Individual") {
  console.log(record.fullName, record.nationalities.join("/"), record.aliases.length);
}
```

Output of this example, run against the live feed on 2026-12-30:

```text
DAWOOD IBRAHIM KASKAR India 23
```

Matching is case-insensitive. Leading and trailing spaces are trimmed. Missing records return `null`.

## By data id

```ts
const same = await client.getByDataId(112138);
console.log(same?.referenceNumber);
```

Output from the same run:

```text
QDi.135
```

`dataId` accepts a string or number. Empty values throw `UNSCValidationError`.

## Related

- [UNSCSanctionsClient](../reference/client.md)
- [Record types](../reference/types.md)
