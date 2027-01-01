/**
 * Product rule (owner): after normalize + dropping particles, any single-token
 * query scores below 80 — including exact equality with a one-word listed
 * name/alias. Strong matches require a multi-token / full name.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseConsolidatedXml, searchConsolidatedList, nameSimilarity } from "../../dist/index.js";
import { fixture } from "../helpers.mjs";

const list = parseConsolidatedXml(fixture("consolidated_sample.xml"));

test("exact one-word queries stay below 80 for nameSimilarity and default search", () => {
  for (const name of ["LET", "ADF", "Hassan", "John", "Dawood"]) {
    assert.ok(nameSimilarity(name, name) < 80, `${name} exact self-score=${nameSimilarity(name, name)}`);
  }
  assert.equal(nameSimilarity("LET", "LET"), 79);
  assert.equal(nameSimilarity("ADF", "ADF"), 79);
  assert.equal(searchConsolidatedList(list, { name: "LET" }).total, 0);
  assert.equal(searchConsolidatedList(list, { name: "ADF" }).total, 0);
  assert.equal(searchConsolidatedList(list, { name: "Dawood" }).total, 0);
});

test("particle-only prefixes do not turn a one-content-token query into a strong hit", () => {
  // "Al-Qaida" normalizes to particles + one content token and must stay below 80.
  assert.ok(nameSimilarity("Al-Qaida", "AL-QAIDA") < 80);
  assert.equal(searchConsolidatedList(list, { name: "Al-Qaida" }).total, 0);
  const capped = searchConsolidatedList(list, { name: "Al-Qaida", minScore: 70 });
  assert.equal(capped.matches[0]?.referenceNumber, "QDe.004");
  assert.ok(capped.matches[0].score < 80);
});
