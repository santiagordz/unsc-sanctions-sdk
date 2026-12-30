# Caching and revalidation

`UNSCSanctionsClient` keeps one in-memory cache entry per language. Each entry stores the raw XML, the parsed list, optional `ETag` / `Last-Modified` values, and the fetch timestamp.

## Freshness

While `Date.now() - fetchedAt < cacheTtlMs`, methods reuse the cached entry and make no HTTP request. The default TTL is `DEFAULT_CACHE_TTL_MS` (3_600_000 ms).

When the TTL has expired, the next load sends `If-None-Match` with the stored ETag when one exists. Without a stored ETag, it downloads the full file again. The possible results are:

- HTTP `304` refreshes `fetchedAt` and reuses the cached XML and parsed list.
- HTTP `200` replaces the cache with the new body.
- Any other non-OK status becomes `UNSCHTTPError`.

`forceRefresh: true` downloads without `If-None-Match`. `clearCache()` removes every language entry.

## Concurrency

Concurrent callers for the same language share one in-flight download promise, so parallel `getList()` calls during a miss do not each hit the network. Calls with `forceRefresh: true` do not share: each one starts its own download.

## Mutation warning

`getList()` returns the cached parsed object. Mutating that object mutates the cache. `getIndividuals()`, `getEntities()`, `getCommittees()`, and `getNationalities()` return new arrays. `getMetadata()` returns a shallow copy of the metadata object.

## Related

- [Configure the client](../guides/configure-the-client.md)
- [UNSCSanctionsClient](../reference/client.md)
