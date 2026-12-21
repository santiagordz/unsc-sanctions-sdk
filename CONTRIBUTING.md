# Contributing

Thanks for your interest in improving `unsc-sanctions-sdk`!

## Getting started

1. Fork the repository and clone your fork.
2. Install dependencies (Node.js 20+):

   ```bash
   npm install
   ```

3. Create a branch for your change:

   ```bash
   git checkout -b my-change
   ```

## Checks

Before opening a pull request, make sure everything passes:

```bash
npm run typecheck
npm run build
npm test
```

The compiled `dist/` directory is committed so the package can be installed directly from GitHub. If you change anything in `src/`, run `npm run build` and commit the updated `dist/` together with your source changes.

If your change affects requests or parsing, also run the optional live test (requires network access to scsanctions.un.org):

```bash
npm run test:live
```

## Guidelines

- Keep the runtime dependency footprint minimal (currently only `cheerio`; HTTP uses Node's built-in `fetch`).
- Keep the public API typed and documented with TSDoc comments.
- Add or update unit tests and fixtures for behavior changes. Fixtures must never contain cookies, session IDs, tokens or captured HAR files.
- Update `README.md` and `CHANGELOG.md` when the public API changes.
- Never commit `.env` files, HAR captures or credentials.

## Reporting bugs

Open an issue using the bug report template and include the SDK version, Node.js version, the parameters you used and the observed vs. expected result.
