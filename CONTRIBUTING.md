# Contributing

## Development setup

1. Fork the repository and clone your fork.
2. Use Node.js 20 or newer.
3. Install dependencies:

   ```bash
   npm install
   ```

4. Create a branch for your change:

   ```bash
   git checkout -b my-change
   ```

## Checks

Run these before you open a pull request:

```bash
npm run typecheck
npm run build
npm test
```

`npm run check` runs typecheck and the unit tests together.

Unit tests use a saved XML fixture under `tests/fixtures/` and do not need network access.

If your change affects downloads or parsing, also run:

```bash
npm run test:live
```

That script hits `https://scsanctions.un.org` and needs network access.

To run the example:

```bash
npm run example
```

## Build output

`dist/` is committed so installs from GitHub work when package managers block build scripts. If you change `src/`, run `npm run build` and commit the updated `dist/` with your source changes.

## Guidelines

- Keep the runtime dependency set small. The only runtime dependency today is `cheerio`. HTTP uses the built-in `fetch`.
- Keep the public API typed. Update TSDoc comments when behavior changes.
- Add or update unit tests and fixtures for behavior changes. Fixtures must not contain cookies, session IDs, tokens, or HAR captures.
- Update `README.md`, `docs/`, and `CHANGELOG.md` when the public API or documented behavior changes.
- Do not commit `.env` files, HAR captures, or credentials.

## Reporting bugs

Open an issue with the bug report template. Include the SDK version, Node.js version, the parameters you used, and the observed versus expected result. Do not attach HAR files or cookies.

## Releases

Publishing is handled by `.github/workflows/publish.yml`. A published GitHub Release (or a manual workflow dispatch) runs `npm publish` with provenance. Do not bump versions or publish from documentation-only pull requests unless the maintainer asks for that.
