# Parser

Exports from `src/parser.ts`.

## `parseConsolidatedXml`

```ts
function parseConsolidatedXml(xml: string): UnscConsolidatedList
```

Parses official Consolidated List XML into typed objects. Pure function. No network access.

| Parameter | Type | Notes |
| --- | --- | --- |
| `xml` | `string` | Full document text |

**Returns:** `UnscConsolidatedList` with:

- `metadata.dateGenerated` from the root `dateGenerated` attribute (empty string if absent)
- `metadata.individualCount` / `metadata.entityCount`
- `metadata.committees` as sorted distinct non-empty `unListType` values
- `individuals` and `entities` arrays

**Behavior details:**

- Requires a root `<CONSOLIDATED_LIST>` element.
- Reads `<INDIVIDUALS>/<INDIVIDUAL>` and `<ENTITIES>/<ENTITY>` only as direct children of those sections.
- Skips empty placeholder aliases, addresses, places of birth, documents, and empty date-of-birth shells.
- Collapses whitespace in text nodes.
- Sets `hasInterpolLink` to `true` only when `HAS_INTERPOL_LINK` equals `YES` (case-insensitive after cleaning).
- Omits optional fields that are blank instead of setting them to empty strings (except required string fields such as `listedOn`, which may be `""`).

**Throws:** `UNSCError` when:

- `xml` is not a non-empty string
- `xml` is truncated or not well-formed (unclosed elements); Cheerio would otherwise auto-close tags and return a silently incomplete list
- the root element `<CONSOLIDATED_LIST>` is missing
