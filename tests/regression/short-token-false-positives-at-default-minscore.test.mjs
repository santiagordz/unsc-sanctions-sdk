/**
 * BUG: Extremely short / stopword queries match listed records at the default
 * minScore (80), including "the" → AL-QAIDA alias "The Base" at score 99 and
 * "Lee" → LASHKAR alias "LET". Dangerous for compliance screening.
 * Likely location: src/search.ts nameSimilarity() whole-token containment
 * boost (≥95 when every query token appears) and high fuzzy scores for short strings.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseConsolidatedXml, searchConsolidatedList } from "../../dist/index.js";
import { fixture } from "../helpers.mjs";

const list = parseConsolidatedXml(fixture("consolidated_sample.xml"));

test("stopword and single-letter queries do not match at default minScore", () => {
  for (const name of ["the", "A", "a"]) {
    const res = searchConsolidatedList(list, { name });
    assert.equal(
      res.total,
      0,
      `expected no matches for ${JSON.stringify(name)} but got ${res.matches
        .map((m) => `${m.referenceNumber}:${m.score}:${m.matchedName}`)
        .join(", ")}`
    );
  }
});

test("very short unrelated tokens do not fuzzy-match listed aliases at default minScore", () => {
  for (const name of ["Lee", "Ali"]) {
    const res = searchConsolidatedList(list, { name });
    assert.equal(
      res.total,
      0,
      `expected no matches for ${JSON.stringify(name)} but got ${res.matches
        .map((m) => `${m.referenceNumber}:${m.score}:${m.matchedName}`)
        .join(", ")}`
    );
  }
});
