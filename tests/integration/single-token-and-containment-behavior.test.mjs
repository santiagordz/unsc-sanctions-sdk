/**
 * Product behavior for the sanctions screener:
 * - Single-token queries (after normalize + dropping particles) never score ≥80,
 *   even when exact against a one-word listed name/alias.
 * - Two shared tokens with a loose phonetic pair inside a longer listed name
 *   are not enough for a strong hit.
 * - Transliteration recall (Osama/Usama) and first+last still work for multi-token queries.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseConsolidatedXml, searchConsolidatedList, nameSimilarity } from "../../dist/index.js";
import { fixture } from "../helpers.mjs";

const list = parseConsolidatedXml(fixture("consolidated_sample.xml"));

test("single-token queries shorter than 4 characters do not match longer listed names", () => {
  for (const name of ["Ali", "Kim", "Lee"]) {
    const res = searchConsolidatedList(list, { name });
    assert.equal(res.total, 0, `${name} total=${res.total}`);
    assert.equal(nameSimilarity(name, `${name} SOMEONE ELSE`), 0);
  }
});

test("a single given-name token contained in a longer listed name stays below default minScore", () => {
  const res = searchConsolidatedList(list, { name: "Dawood" });
  assert.equal(res.total, 0, `Dawood should not clear minScore; got ${JSON.stringify(res.matches[0])}`);
  const score = nameSimilarity("Dawood", "DAWOOD IBRAHIM KASKAR");
  assert.ok(score < 80, `Dawood score=${score}`);
});

test("exact one-word listed names still stay below the strong-match floor", () => {
  assert.equal(nameSimilarity("LET", "LET"), 79);
  assert.equal(nameSimilarity("ADF", "ADF"), 79);
  assert.equal(searchConsolidatedList(list, { name: "LET" }).total, 0);
  assert.equal(searchConsolidatedList(list, { name: "ADF" }).total, 0);
  const letHit = searchConsolidatedList(list, { name: "LET", minScore: 70 }).matches[0];
  const adfHit = searchConsolidatedList(list, { name: "ADF", minScore: 70 }).matches[0];
  assert.equal(letHit?.referenceNumber, "QDe.118");
  assert.equal(letHit?.score, 79);
  assert.equal(adfHit?.referenceNumber, "CDe.001");
  assert.equal(adfHit?.score, 79);
});

test("two content tokens inside a longer listed name stay below default minScore", () => {
  const res = searchConsolidatedList(list, { name: "Ibrahim Hassan" });
  assert.equal(
    res.total,
    0,
    `Ibrahim Hassan should not clear minScore; got ${JSON.stringify(res.matches[0])}`
  );
  assert.ok(nameSimilarity("Ibrahim Hassan", "Dawood Hasan Ibrahim Kaskar") < 80);
  assert.ok(nameSimilarity("Ibrahim Hassan", "SAB'AWI IBRAHIM HASSAN AL-TIKRITI") < 80);
  assert.ok(nameSimilarity("Hassan Ali", "OMAR ALI HUSSAIN") < 80);
});

test("first+last of a longer listed name still clears default minScore", () => {
  assert.ok(nameSimilarity("Dawood Kaskar", "DAWOOD IBRAHIM KASKAR") >= 95);
  assert.ok(nameSimilarity("Sabawi Tikriti", "SAB'AWI IBRAHIM HASSAN AL-TIKRITI") >= 95);
});

test("listed Usama spelling still recalls Al-Qaida at default minScore", () => {
  const res = searchConsolidatedList(list, { name: "Usama Bin Laden" });
  const hit = res.matches.find((m) => m.referenceNumber === "QDe.004");
  assert.ok(hit && hit.score >= 80, `Usama Bin Laden score=${hit?.score}`);
});

test("common two-token western names stay below default minScore against a short unrelated alias", () => {
  for (const name of ["John Smith", "Maria Garcia", "Jose Lopez"]) {
    const res = searchConsolidatedList(list, { name });
    assert.equal(res.total, 0, `${name} unexpectedly matched ${res.matches[0]?.matchedName}`);
  }
});
