/**
 * Verified Round 5 behavior: restored recall thresholds, previous phonetic FPs
 * closed, documented transliterations still clear minScore for multi-token queries,
 * and the single-token product rule still holds.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseConsolidatedXml, searchConsolidatedList, nameSimilarity } from "../../dist/index.js";
import { fixture } from "../helpers.mjs";

const list = parseConsolidatedXml(fixture("consolidated_sample.xml"));

test("previous loose-phonetic false positives stay below default minScore", () => {
  assert.ok(nameSimilarity("Omar Abbas", "AMRU AL-ABSI") < 80);
  assert.ok(nameSimilarity("Hassan Salem", "HOSEIN SALIMI") < 80);
  assert.ok(nameSimilarity("Ming", "MINING") < 80);
  assert.ok(nameSimilarity("John", "JOHNSON") < 80);
});

test("documented multi-token transliterations still score strongly", () => {
  assert.ok(nameSimilarity("Osama Bin Laden", "Usama Bin Laden") >= 95);
  assert.ok(nameSimilarity("Hannibal Gaddafi", "HANNIBAL MUAMMAR QADHAFI") >= 80);
  assert.ok(nameSimilarity("Mohammed Hamza Zubaidi", "MUHAMMAD HAMZA ZUBAIDI") >= 80);
  assert.ok(nameSimilarity("Saddam Husain Al-Tikriti", "SADDAM HUSSEIN AL-TIKRITI") >= 80);
});

test("single-token queries including exact listed shorts stay below 80", () => {
  assert.equal(nameSimilarity("LET", "LET"), 79);
  assert.equal(searchConsolidatedList(list, { name: "ADF" }).total, 0);
  assert.equal(searchConsolidatedList(list, { name: "Dawood" }).total, 0);
});
