/**
 * Product behavior for the sanctions screener after Round 4:
 * - Single-token queries never clear default minScore unless exact (full-name rule).
 * - Two shared tokens inside a longer listed name are not enough for a strong hit.
 * - Transliteration recall (Osama/Usama) and exact acronyms still work.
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

test("two content tokens inside a longer listed name stay below default minScore", () => {
  // Fixture alias contains Ibrahim and Hasan≈Hassan, but those are not first+last
  // and cover less than 2/3 of the candidate — not a strong hit.
  const res = searchConsolidatedList(list, { name: "Ibrahim Hassan" });
  assert.equal(
    res.total,
    0,
    `Ibrahim Hassan should not clear minScore; got ${JSON.stringify(res.matches[0])}`
  );
  assert.ok(nameSimilarity("Ibrahim Hassan", "Dawood Hasan Ibrahim Kaskar") < 80);
  assert.ok(nameSimilarity("Ibrahim Hassan", "SAB'AWI IBRAHIM HASSAN AL-TIKRITI") < 80);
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
