# Consolidated List data

The SDK models the official UNSC Consolidated List XML published at:

```text
https://scsanctions.un.org/resources/xml/{lang}/consolidated.xml
```

`{lang}` is one of `en`, `ar`, `ch`, `fr`, `ru`, or `sp`. The client builds that URL with `consolidatedXmlUrl()`.

## What you get after parsing

`parseConsolidatedXml` (and `getList`) return:

- `metadata`: `dateGenerated`, counts, sorted distinct `committees`, and optional `language` / `etag` / `lastModified` when the client downloaded the file
- `individuals`: typed `UnscIndividual` records
- `entities`: typed `UnscEntity` records

Individuals expose name parts (`firstName` through `fourthName`), `fullName`, titles, designations, nationalities, dates and places of birth, and identity documents. Entities expose `name` (from XML `FIRST_NAME`) and entity aliases.

Shared fields include `dataId`, `referenceNumber`, `unListType`, `listedOn`, `listedOnDate`, aliases, addresses, INTERPOL link flags, and update or review dates.

## Parsing choices that affect consumers

- Empty placeholder XML elements (empty aliases, addresses, documents, places of birth, and bare date-of-birth shells) are omitted.
- Whitespace used to wrap long XML text is collapsed to single spaces.
- `listedOnDate` is the first 10 characters of `listedOn`, so values such as `2015-07-01-04:00` still compare as `2015-07-01`.
- Blank `SORT_KEY` and `SORT_KEY_LAST_MOD` become `null`.

## Limits

- The UN can change the XML schema or publish unexpected values. Optional string unions in the types include an open string escape hatch for that reason.
- Counts and committee names change when the feed is regenerated. Read them from `getMetadata()` instead of hard-coding them.
- This package does not call the unofficial JSON search endpoint used by `search.sanctions.un.org`. Screening runs locally against the XML.

## Related

- [Record types](../reference/types.md)
- [parseConsolidatedXml](../reference/parser.md)
