import { test } from "node:test";
import assert from "node:assert/strict";
import { canonicalizeNameToken } from "../../dist/index.js";

test("known transliteration synonyms share a canonical form", () => {
  assert.equal(canonicalizeNameToken("mohammed"), canonicalizeNameToken("muhammad"));
  assert.equal(canonicalizeNameToken("mohamed"), canonicalizeNameToken("muhammad"));
  assert.equal(canonicalizeNameToken("osama"), canonicalizeNameToken("usama"));
  assert.equal(canonicalizeNameToken("hussein"), canonicalizeNameToken("husain"));
  assert.equal(canonicalizeNameToken("hussain"), canonicalizeNameToken("husain"));
  assert.equal(canonicalizeNameToken("gaddafi"), canonicalizeNameToken("qadhafi"));
  assert.equal(canonicalizeNameToken("qaddafi"), canonicalizeNameToken("qadhafi"));
  assert.equal(canonicalizeNameToken("abdul"), canonicalizeNameToken("abdel"));
  assert.equal(canonicalizeNameToken("abdul"), canonicalizeNameToken("abd"));
});

test("unrelated loose pairs do not collapse to the same canonical form", () => {
  assert.notEqual(canonicalizeNameToken("omar"), canonicalizeNameToken("amru"));
  assert.notEqual(canonicalizeNameToken("omar"), canonicalizeNameToken("amir"));
  assert.notEqual(canonicalizeNameToken("amru"), canonicalizeNameToken("amir"));
  assert.notEqual(canonicalizeNameToken("abbas"), canonicalizeNameToken("absi"));
  assert.notEqual(canonicalizeNameToken("hassan"), canonicalizeNameToken("hosein"));
  assert.notEqual(canonicalizeNameToken("salem"), canonicalizeNameToken("salimi"));
});

test("digraph rewrites map Gaddafi-family spellings without a synonym hit on the raw token", () => {
  // gadafi is not in the synonym table; rewrite path should still meet qadhafi.
  assert.equal(canonicalizeNameToken("gadafi"), canonicalizeNameToken("qadhafi"));
});
