/**
 * BUG: After the 1:1 strong-token redesign, "Osama" no longer counts as a strong
 * match for the listed spelling "Usama" (token similarity is below 0.9, so the
 * pair scores 0). Queries that used to clear minScore 80 now miss Al-Qaida.
 *
 * Reproduced on the sample fixture, whose QDe.004 aliases include
 * "Usama Bin Laden Network":
 *   search({ name: "Osama Bin Laden" }) -> QDe.004 score 57, default total 0
 * Pre-redesign nameSimilarity("Osama Bin Laden", "Usama Bin Laden Network") was 89.
 *
 * Likely location: src/search.ts tokenPairSimilarity / STRONG_TOKEN_SIM.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseConsolidatedXml, searchConsolidatedList } from "../../dist/index.js";
import { fixture } from "../helpers.mjs";

const list = parseConsolidatedXml(fixture("consolidated_sample.xml"));

test("Osama Bin Laden still recalls the listed Usama Bin Laden alias at default minScore", () => {
  const res = searchConsolidatedList(list, { name: "Osama Bin Laden" });
  const hit = res.matches.find((m) => m.referenceNumber === "QDe.004");
  assert.ok(
    hit && hit.score >= 80,
    `expected QDe.004 >=80 for "Osama Bin Laden" but got score=${hit?.score ?? "none"} matched=${hit?.matchedName ?? "none"} total=${res.total}`
  );
});

test("Osama Bin Ladin still recalls the listed Usama Bin Laden alias at default minScore", () => {
  const res = searchConsolidatedList(list, { name: "Osama Bin Ladin" });
  const hit = res.matches.find((m) => m.referenceNumber === "QDe.004");
  assert.ok(
    hit && hit.score >= 80,
    `expected QDe.004 >=80 for "Osama Bin Ladin" but got score=${hit?.score ?? "none"} matched=${hit?.matchedName ?? "none"} total=${res.total}`
  );
});
