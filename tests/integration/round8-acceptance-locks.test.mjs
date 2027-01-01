/**
 * Final Round 8 locks: particles add no quality; lone 1-edit cannot clear 80;
 * Abu Khalid residual closed; Abu Omar exact still clears; Osama bin Laden and
 * Ayman al-Zawahiri still recall; single-written-word cap holds.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseConsolidatedXml,
  searchConsolidatedList,
  nameSimilarity,
} from "../../dist/index.js";
import { fixture } from "../helpers.mjs";

const list = parseConsolidatedXml(fixture("consolidated_sample.xml"));

const particleXml = `<?xml version="1.0"?>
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
    <INDIVIDUAL>
      <DATAID>2</DATAID>
      <FIRST_NAME>SOME</FIRST_NAME>
      <SECOND_NAME>PERSON</SECOND_NAME>
      <UN_LIST_TYPE>Al-Qaida</UN_LIST_TYPE>
      <REFERENCE_NUMBER>QDi.241</REFERENCE_NUMBER>
      <LISTED_ON>2008-01-01</LISTED_ON>
      <INDIVIDUAL_ALIAS>
        <QUALITY>Good</QUALITY>
        <ALIAS_NAME>Abu Khalil</ALIAS_NAME>
      </INDIVIDUAL_ALIAS>
    </INDIVIDUAL>
  </INDIVIDUALS>
  <ENTITIES>
    <ENTITY>
      <DATAID>10</DATAID>
      <FIRST_NAME>Usama Bin Laden Network</FIRST_NAME>
      <UN_LIST_TYPE>Al-Qaida</UN_LIST_TYPE>
      <REFERENCE_NUMBER>QDe.004</REFERENCE_NUMBER>
      <LISTED_ON>2001-01-01</LISTED_ON>
      <ENTITY_ALIAS>
        <QUALITY>Good</QUALITY>
        <ALIAS_NAME>Al-Qaida</ALIAS_NAME>
      </ENTITY_ALIAS>
    </ENTITY>
  </ENTITIES>
</CONSOLIDATED_LIST>`;

const particleList = parseConsolidatedXml(particleXml);

test("Round 7 Abu Khalid residual stays below default minScore", () => {
  assert.ok(nameSimilarity("Abu Khalid", "Abu Khalil") < 80);
  assert.equal(searchConsolidatedList(particleList, { name: "Abu Khalid" }).total, 0);
});

test("Abu Omar exact still clears minScore; single-word forms stay capped", () => {
  assert.ok(nameSimilarity("Abu Omar", "ABU OMAR") >= 80);
  assert.ok(
    searchConsolidatedList(particleList, { name: "Abu Omar" }).matches.some(
      (m) => m.referenceNumber === "QDi.OMAR" && m.score >= 80
    )
  );
  assert.equal(nameSimilarity("Omar", "Omar"), 79);
  assert.equal(nameSimilarity("Al Omar", "Al Omar"), 79);
  assert.equal(searchConsolidatedList(list, { name: "ADF" }).total, 0);
});

test("Osama bin Laden and particle-adjacent listed forms still recall", () => {
  assert.ok(nameSimilarity("Osama bin Laden", "Usama Bin Laden Network") >= 80);
  assert.ok(nameSimilarity("Osama Bin Laden", "Usama Bin Laden") >= 80);
  const res = searchConsolidatedList(particleList, { name: "Osama bin Laden" });
  assert.ok(res.matches.some((m) => m.referenceNumber === "QDe.004" && m.score >= 80));
});

test("lone original-form 1-edit without another boost content token stays under 80", () => {
  // Two tokens both only weak-edit → capped; one weak + one boost still OK elsewhere.
  assert.ok(nameSimilarity("Khalid Xx", "Khalil Yy") < 80);
  assert.ok(nameSimilarity("Abu Khalid", "Abu Khalil") < 80);
});
