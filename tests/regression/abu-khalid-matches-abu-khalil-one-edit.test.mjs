/**
 * BUG: After Round 7, "Abu X" queries are two written words and can clear
 * minScore 80. Original-form 1-edit on tokens longer than 5 letters is weak
 * (0.72) and "cannot alone clear 80", but paired with an exact `abu` match it
 * still yields ≥80 — so distinct kunyas collide.
 *
 * Evidence:
 *   nameSimilarity("Abu Khalid", "Abu Khalil") === 86
 *   nameSimilarity("Khalid", "Khalil") path via filler also ≥80 in multi-token
 * Live (dateGenerated 2027-01-01T00:00:07.124Z):
 *   search({ name: "Abu Khalid" }) → QDi.059/241/344 aliases "Abu Khalil" / "ABU-KHALIL" score 86
 *
 * Khalid and Khalil are different names (canon galid≠galil); they are one
 * original-form edit apart (d↔l) with length 6.
 *
 * Likely location: src/search.ts tokenPairMatch() weak 1-edit + score blend
 * when one token is boost-grade exact.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseConsolidatedXml,
  searchConsolidatedList,
  nameSimilarity,
  canonicalizeNameToken,
} from "../../dist/index.js";

const xml = `<?xml version="1.0"?>
<CONSOLIDATED_LIST dateGenerated="2026-01-01T00:00:00Z">
  <INDIVIDUALS>
    <INDIVIDUAL>
      <DATAID>1</DATAID>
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
</CONSOLIDATED_LIST>`;

const list = parseConsolidatedXml(xml);

test("Abu Khalid does not clear default minScore against listed Abu Khalil", () => {
  assert.notEqual(canonicalizeNameToken("khalid"), canonicalizeNameToken("khalil"));
  assert.ok(
    nameSimilarity("Abu Khalid", "Abu Khalil") < 80,
    `Abu Khalid/Abu Khalil=${nameSimilarity("Abu Khalid", "Abu Khalil")}`
  );
  const res = searchConsolidatedList(list, { name: "Abu Khalid" });
  const hit = res.matches.find((m) => m.referenceNumber === "QDi.241");
  assert.equal(
    hit,
    undefined,
    `expected no default match for Abu Khalid against Abu Khalil but got score=${hit?.score}`
  );
});
