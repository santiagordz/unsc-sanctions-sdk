# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed

- Name matching no longer boosts short single-token / stopword queries (e.g. `"the"`, `"Lee"`) above the default `minScore`.
- Bidirectional token coverage (harmonic mean + coverage-gated string similarity) stops common two-token names from matching unrelated single-token / loosely similar aliases (e.g. `"John Smith"` vs `"John"`).
- Redesigned `nameSimilarity` around exclusive 1:1 token alignment and strong-match coverage fractions (blocks `"John Johnson"`≈`"John"`, `"Kwame"`≈`"Kamel"`, etc. at default `minScore` while keeping listed-name recall).
- Restored transliteration recall via an explicit synonym + digraph table (`Osama`/`Usama`, `Mohammed`/`Muhammad`, `Gaddafi`/`Qadhafi`, `Hussein`/`Husain`, `Abdul`/`Abdel`) instead of a generic consonant-skeleton fold (which falsely matched `Omar`≈`Amru` / `Abbas`≈`Absi`).
- Boost-grade token matches are exact or documented canonical equality only. A single edit is applied on the original token (never after digraph rewrites), only when both sides are longer than 5 letters, at weak weight — closing `Hassan Rahman`→`RAHMANI`, `Omar Karim`→`Gharib`, and short pairs like `Hasan`/`Hasin`.
- Particle joining covers `Abu Bakr` ↔ `Abubakar` (with `bakr`/`bakar` synonyms); corporate suffixes (`CO`, `LTD`, `LLC`, …) are treated as non-content like particles.
- `normalizeName` strips parenthetical segments and orphan parentheses on both query and candidate, so `ABZAR CO.)` / `ABZAR CO.` / `ABZAR CO` score identically against listed `ABZAR … CO. (BK CO.)`.
- Transliteration table covers Yusuf/Yousef/Youssef, Said/Saeed/Sayed/Sayyid, and other live-list vowel variants (Yunus/Younis, Ayman/Aiman, Usman/Othman, Suleiman/Sulayman, …) without a generic vowel fold.
- Single-word product-rule cap counts words the user wrote (articles + corporate suffixes ignored) before abu-join, so `Abu Omar` can clear 80 while `Omar` / `Al Omar` / `ABZAR CO` stay ≤79.
- Particles (`abu`, `bin`, `ibn`, `al`, …) align for coverage when written (`abu`/`bin`/`ibn` required) but do not count as content words for the ≤79 product-rule cap and do not add match quality. A single content word stays ≤79 unless the full query including a kinship particle boost-matches a multi-word form (`Abu Omar`↔`ABU OMAR` = 100; `Bin Hassan`↔`Hassan` ≤79).
- A single original-form edit cannot clear 80 unless another content token is an exact or canonical match (`Abu Khalid` no longer hits `Abu Khalil`).
- Listed names with parenthetical aliases are expanded into separate candidates (outer text + each trailing `(…)` alias/acronym) before scoring, so Latin forms buried in Arabic aliases (e.g. Baghdadi) still recall while `normalizeName` continues to strip parentheses for single-string tokenization.
- Parenthetical segments are classified (`alias_or_acronym` / `location_or_branch` / `country_or_place` / `list_marker` / `document_or_date`) so branch notes and country qualifiers (e.g. `BRANCH LOCATED IN…`, `UNION OF THE COMOROS`) are not promoted to searchable aliases.
- Containment boost now also requires candidate coverage (first+last or ≥ 2/3 content tokens), so shared middle tokens like `"Ibrahim Hassan"` inside a longer listed name stay below default `minScore`.
- Apostrophes inside names no longer split tokens (`SAB'AWI` → `sabawi`).
- `parseConsolidatedXml` rejects truncated or unclosed XML instead of returning a silently incomplete list.
- `searchConsolidatedList` rejects empty, whitespace-only, and `null` `name` values with `UNSCValidationError`.
- `nameSimilarity` / search `name` reject inputs longer than `MAX_NAME_LENGTH` (512) to avoid pathological Levenshtein cost.

### Changed

- **Product rule:** after normalize + dropping particles, a one-word query never scores above 79 — including exact equality with a one-word listed name/alias. It can still appear when `minScore` is lowered; use a full name for a strong match. Multi-token exact equality still scores 100.
- Containment boosts ignore loose phonetic pairs (e.g. `Hassan`/`Hussain`) unless length is nearly equal; blocks `Hassan Ali`→`OMAR ALI HUSSAIN` at default `minScore` without dropping `Osama`/`Usama` recall.
- README example output uses the live score for `"Dawood Ibrahim"` after the current matcher.

### Added

- ESLint flat config (`npm run lint`) with TypeScript support.
- `MAX_NAME_LENGTH` export.
- npm `overrides` for `parse5` and `css-what` to clear audit findings that can be fixed without breaking Cheerio; remaining `domutils` issues require a Cheerio major that would break the parser.

## [0.1.1] - 2026-12-30

### Changed

- Documentation reorganized to the project documentation standard (`README.md`, `CONTRIBUTING.md`, `SECURITY.md`, and `docs/`).

## [0.1.0] - 2026-12-21

### Added

- `UNSCSanctionsClient`: typed client for the official UNSC Consolidated List XML (`https://scsanctions.un.org/resources/xml/{lang}/consolidated.xml`).
  - `getList()`, `getRawXml()`, `getMetadata()`, `getIndividuals()`, `getEntities()`.
  - `getByReferenceNumber()`, `getByDataId()`, `getCommittees()`, `getNationalities()`.
  - `search()` and `clearCache()`.
  - In-memory caching with configurable TTL (`cacheTtlMs`, default 1 hour), `ETag` / `If-None-Match` revalidation and `forceRefresh`.
  - Support for all six published languages: `en`, `ar`, `ch`, `fr`, `ru`, `sp`.
- `parseConsolidatedXml()`: pure parser covering every field of `<INDIVIDUAL>` and `<ENTITY>`, skipping empty placeholder elements.
- `searchConsolidatedList()`: offline screening with Unicode/diacritic-insensitive fuzzy matching (token + Jaro-Winkler/Levenshtein hybrid) across primary names, aliases and original-script names; filters for `type`, `committee` / `unListType`, `referenceNumber`, `nationality`, `country`, `documentNumber`, `listedAfter`, `listedBefore`, `minScore` (default 80) and `limit`; `score: null` for filter-only searches.
- Errors: `UNSCError`, `UNSCHTTPError`, `UNSCValidationError`.
- Unit tests with a real XML fixture, live smoke test (`npm run test:live`) and example (`examples/basic-screening.ts`).
