# Troubleshooting

## `UNSCValidationError: Unsupported language`

**Symptom:** Creating the client or calling `getRawXml({ language })` throws for values such as `es`, `zh`, or `cn`.

**Cause:** The SDK only accepts `en`, `ar`, `ch`, `fr`, `ru`, and `sp`. Chinese is `ch`. Spanish is `sp`.

**Fix:** Pass a supported code. Example: `language: "sp"`.

## `UNSCValidationError` from `search`

**Symptom:** `search` or `searchConsolidatedList` throws before returning matches.

**Cause:** Invalid parameters. Common cases from the tests:

- `type` not `Individual` or `Entity`
- `minScore` outside 0-100 or not finite
- `limit` not a positive integer
- `listedAfter` / `listedBefore` not `YYYY-MM-DD`
- `committee` and `unListType` both set to different values
- `documentNumber` with no letters or digits
- Non-string `name`

**Fix:** Correct the parameter. The error’s `param` and `value` fields name the problem when known.

## `UNSCHTTPError` with status 404 or 5xx

**Symptom:** `getList` / `getRawXml` fails with `UNSCHTTPError`.

**Cause:** The HTTP response was not OK. The error includes `status` and the requested `url`.

**Fix:** Confirm `baseUrl` and `language`. Retry later on transient 5xx responses. Do not use unsupported language codes; those fail validation before the request.

## `UNSCError: Network error while fetching ...`

**Symptom:** Download fails with a wrapped network error.

**Cause:** The underlying `fetch` rejected (DNS, TLS, offline host, or a custom `fetch` that throws).

**Fix:** Check connectivity to `scsanctions.un.org`, or inject a working `fetch` / offline XML workflow. See [Work offline](./guides/work-offline.md).

## `UNSCError` about missing `<CONSOLIDATED_LIST>`

**Symptom:** Parsing fails after a 200 response, or `parseConsolidatedXml` throws on local input.

**Cause:** The body is empty or is not a Consolidated List document.

**Fix:** Verify you saved the XML from the official consolidated endpoint, not an HTML error page.

## Name search returns no matches

**Symptom:** `count` is `0` for a name you expect to find.

**Cause:** Default `minScore` is 80. Filters such as `type` or `committee` may also exclude the record.

**Fix:** Retry with a lower `minScore`, remove extra filters, and confirm the record still exists with `getByReferenceNumber` when you know the reference.

## Filter-only search shows `score: null`

**Symptom:** Matches exist but every `score` is `null`.

**Cause:** This is expected when you omit `name`. Similarity is not computed for filter-only searches.

**Fix:** Pass `name` if you need scores.
