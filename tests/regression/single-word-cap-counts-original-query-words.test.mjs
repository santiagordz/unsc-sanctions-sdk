/**
 * Product rule (Santi): the ≤79 cap counts content words the user wrote
 * (articles al/el and corporate suffixes ignored), NOT the post-abu-join
 * token sequence. Particle join is only for matching.
 *
 *   Abu Omar  → 2 written words → can clear 80 against ABU OMAR
 *   Omar      → 1 word → ≤79
 *   Al Omar   → article + Omar → ≤79
 *   ABZAR CO  → content + corporate → ≤79
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseConsolidatedXml, searchConsolidatedList, nameSimilarity } from "../../dist/index.js";

const xml = `<?xml version="1.0"?>
<CONSOLIDATED_LIST dateGenerated="2026-01-01T00:00:00Z">
  <INDIVIDUALS>
    <INDIVIDUAL>
      <DATAID>1</DATAID>
      <FIRST_NAME>ABU</FIRST_NAME>
      <SECOND_NAME>OMAR</SECOND_NAME>
      <UN_LIST_TYPE>Al-Qaida</UN_LIST_TYPE>
      <REFERENCE_NUMBER>QDi.OMAR</REFERENCE_NUMBER>
      <LISTED_ON>2010-01-01</LISTED_ON>
    </INDIVIDUAL>
  </INDIVIDUALS>
  <ENTITIES>
    <ENTITY>
      <DATAID>10</DATAID>
      <FIRST_NAME>ABZAR BORESH KAVEH CO. (BK CO.)</FIRST_NAME>
      <UN_LIST_TYPE>Iran</UN_LIST_TYPE>
      <REFERENCE_NUMBER>IRe.002</REFERENCE_NUMBER>
      <LISTED_ON>2008-01-01</LISTED_ON>
    </ENTITY>
  </ENTITIES>
</CONSOLIDATED_LIST>`;

const list = parseConsolidatedXml(xml);

test("Abu Omar exact against ABU OMAR clears default minScore (two written words)", () => {
  assert.ok(nameSimilarity("Abu Omar", "ABU OMAR") >= 80);
  const res = searchConsolidatedList(list, { name: "Abu Omar" });
  const hit = res.matches.find((m) => m.referenceNumber === "QDi.OMAR");
  assert.ok(hit && hit.score >= 80, `score=${hit?.score}`);
});

test("single written word Omar stays at the product-rule cap 79", () => {
  assert.equal(nameSimilarity("Omar", "Omar"), 79);
  assert.equal(nameSimilarity("Omar", "ABU OMAR"), 79);
  assert.ok(nameSimilarity("Omar", "ABU OMAR") < 80);
});

test("Al Omar (article + one name) stays at the product-rule cap 79", () => {
  assert.equal(nameSimilarity("Al Omar", "Al Omar"), 79);
  assert.ok(nameSimilarity("Al Omar", "ABU OMAR") < 80);
});

test("ABZAR CO (content + corporate suffix) stays at the product-rule cap 79", () => {
  assert.equal(nameSimilarity("ABZAR CO", "ABZAR CO"), 79);
  assert.ok(nameSimilarity("ABZAR CO", "ABZAR BORESH KAVEH CO. (BK CO.)") < 80);
  assert.equal(searchConsolidatedList(list, { name: "ABZAR CO" }).total, 0);
});
