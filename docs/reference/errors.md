# Errors

Exports from `src/errors.ts`.

## `UNSCError`

```ts
class UNSCError extends Error {
  constructor(message: string, options?: { cause?: unknown });
}
```

Base class for all SDK errors. `.name` is `"UNSCError"`.

Also thrown directly for:

- network failures inside the client (`message` starts with `Network error while fetching`, `cause` set when available)
- `parseConsolidatedXml` failures (empty input, missing `<CONSOLIDATED_LIST>`, or truncated / malformed XML)

## `UNSCValidationError`

```ts
class UNSCValidationError extends UNSCError {
  readonly param?: string;
  readonly value?: unknown;

  constructor(message: string, param?: string, value?: unknown);
}
```

Thrown for invalid constructor options or search parameters. `.name` is `"UNSCValidationError"`.

| Property | Meaning |
| --- | --- |
| `param` | Parameter name when known (`"language"`, `"minScore"`, …) |
| `value` | Rejected value |

## `UNSCHTTPError`

```ts
class UNSCHTTPError extends UNSCError {
  readonly status: number;
  readonly url?: string;

  constructor(status: number, message: string, url?: string);
}
```

Thrown when a Consolidated List download returns a non-OK HTTP status. `.name` is `"UNSCHTTPError"`.

| Property | Meaning |
| --- | --- |
| `status` | HTTP status code |
| `url` | Requested consolidated XML URL |
