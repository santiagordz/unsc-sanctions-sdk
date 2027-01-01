/**
 * Said / Saeed / Sayed / Sayyid must share a boost-grade transliteration form.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { nameSimilarity, canonicalizeNameToken } from "../../dist/index.js";

test("Said family spellings share a canonical form and score strongly in multi-token names", () => {
  const forms = ["said", "saeed", "sayed", "sayyid", "sayeed"];
  const canon = forms.map((f) => canonicalizeNameToken(f));
  assert.ok(
    canon.every((c) => c === canon[0]),
    `expected one canonical form, got ${JSON.stringify(Object.fromEntries(forms.map((f, i) => [f, canon[i]])))}`
  );
  assert.ok(nameSimilarity("Sayed Hassan", "Said Hassan") >= 80);
  assert.ok(nameSimilarity("Saeed Ali", "Sayed Ali") >= 80);
});
