# Configure the client

Use this when you need a non-default language, cache lifetime, base URL, user agent, or `fetch` implementation.

## Options

```ts
import { UNSCSanctionsClient } from "unsc-sanctions-sdk";

const client = new UNSCSanctionsClient({
  language: "fr",
  cacheTtlMs: 0,
  userAgent: "my-app/2.0",
  baseUrl: "https://scsanctions.un.org",
});
```

| Option | Default | Notes |
| --- | --- | --- |
| `baseUrl` | `https://scsanctions.un.org` | Must be an `http://` or `https://` URL. Trailing slashes are stripped. |
| `language` | `"en"` | One of `en`, `ar`, `ch`, `fr`, `ru`, `sp` (case-insensitive). |
| `userAgent` | `unsc-sanctions-sdk/<version>` | Sent on every download request. `<version>` is the installed package version. |
| `cacheTtlMs` | `3600000` (1 hour) | `0` contacts the server on every call, except calls that join a download already in progress. |
| `fetch` | global `fetch` | Useful in tests. Must be a function. |

Unsupported languages such as `es`, `zh`, and `cn` throw `UNSCValidationError` before any request.

## Force a fresh download

```ts
await client.getList({ forceRefresh: true });
client.clearCache();
```

`forceRefresh: true` skips the TTL and does not send `If-None-Match`. `clearCache()` drops every language entry.

## Related

- [Caching](../concepts/caching.md)
- [UNSCSanctionsClientOptions](../reference/types.md#unscsanctionsclientoptions)
