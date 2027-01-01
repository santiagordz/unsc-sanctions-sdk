/**
 * Verified screening behavior after the token-coverage redesign.
 * These cases are product decisions for a sanctions screener, not asserts that
 * the scores are desirable: they lock what the current matcher actually does.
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

test("a single given-name token contained in a longer listed name scores at least 95", () => {
  const res = searchConsolidatedList(list, { name: "Dawood" });
  const hit = res.matches.find((m) => m.referenceNumber === "QDi.135");
  assert.ok(hit, "expected Dawood to match QDi.135");
  assert.ok(hit.score >= 95, `Dawood score=${hit.score}`);
  assert.equal(nameSimilarity("Dawood", "DAWOOD IBRAHIM KASKAR"), 95);
});

test("a two-token query scores at least 95 when both tokens appear in a longer listed name", () => {
  // Fixture alias "Daud Hasan Shaikh Ibrahim Kaskar" contains Ibrahim and Hasan≈Hassan.
  const res = searchConsolidatedList(list, { name: "Ibrahim Hassan" });
  const hit = res.matches.find((m) => m.referenceNumber === "QDi.135");
  assert.ok(hit, "expected Ibrahim Hassan to match QDi.135 via contained tokens");
  assert.ok(hit.score >= 95, `Ibrahim Hassan score=${hit.score} matched=${hit.matchedName}`);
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
