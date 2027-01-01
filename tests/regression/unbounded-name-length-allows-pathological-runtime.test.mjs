/**
 * BUG: nameSimilarity / searchConsolidatedList accept arbitrarily long name
 * strings. Levenshtein is O(n*m); ~10k characters takes multiple seconds per
 * comparison, so a single search can hang a process (DoS / availability).
 * Likely location: src/search.ts nameSimilarity()/levenshtein() with no max length.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseConsolidatedXml,
  searchConsolidatedList,
  nameSimilarity,
  UNSCValidationError,
} from "../../dist/index.js";
import { fixture } from "../helpers.mjs";

const list = parseConsolidatedXml(fixture("consolidated_sample.xml"));

test("rejects extremely long name inputs instead of running unbounded fuzzy matching", () => {
  const long = "a".repeat(100_000);
  assert.throws(() => nameSimilarity(long, "Dawood Ibrahim"), UNSCValidationError);
  assert.throws(() => searchConsolidatedList(list, { name: long }), UNSCValidationError);
});
