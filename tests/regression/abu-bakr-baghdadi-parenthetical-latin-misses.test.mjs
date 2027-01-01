/**
 * BUG: UNSC often stores Arabic original-script aliases with the Latin form
 * inside parentheses, e.g.
 *   أبو بكر البغدادي … (Abu Bakr al-Baghdadi al-Husayni al-Quraishi; Abu Bakr al-Baghdadi)
 * normalizeName strips parentheticals on both sides, so the Latin Baghdadi
 * tokens never enter matching. A Latin query then misses QDi.299 and may hit
 * an unrelated short "Abu Bakr" alias instead.
 *
 * Live evidence (dateGenerated 2027-01-01T00:00:07.124Z):
 *   search({ name: "Abu Bakr al-Baghdadi" }) → QDi.028 "Bakr, Abu" score 80
 *   QDi.299 (IBRAHIM … AL-BADRI …) not returned; nameSimilarity vs its
 *   parenthetical Latin alias is 0 after stripping (...).
 *
 * Likely location: src/search.ts normalizeName() drop of \\([^)]*\\) before
 * tokenizing aliases that embed Latin inside parentheses.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseConsolidatedXml,
  searchConsolidatedList,
  nameSimilarity,
  normalizeName,
} from "../../dist/index.js";

const latinInParens =
  "أبو بكر البغدادي الحسيني القريشي (Abu Bakr al-Baghdadi al-Husayni al-Quraishi; Abu Bakr al-Baghdadi)";

const xml = `<?xml version="1.0"?>
<CONSOLIDATED_LIST dateGenerated="2026-01-01T00:00:00Z">
  <INDIVIDUALS>
    <INDIVIDUAL>
      <DATAID>1</DATAID>
      <FIRST_NAME>IBRAHIM</FIRST_NAME>
      <SECOND_NAME>AWWAD</SECOND_NAME>
      <THIRD_NAME>IBRAHIM</THIRD_NAME>
      <FOURTH_NAME>ALI</FOURTH_NAME>
      <FIFTH_NAME>AL-BADRI</FIFTH_NAME>
      <UN_LIST_TYPE>Al-Qaida</UN_LIST_TYPE>
      <REFERENCE_NUMBER>QDi.299</REFERENCE_NUMBER>
      <LISTED_ON>2011-01-01</LISTED_ON>
      <INDIVIDUAL_ALIAS>
        <QUALITY>Good</QUALITY>
        <ALIAS_NAME>${latinInParens}</ALIAS_NAME>
      </INDIVIDUAL_ALIAS>
    </INDIVIDUAL>
    <INDIVIDUAL>
      <DATAID>2</DATAID>
      <FIRST_NAME>AHMAD</FIRST_NAME>
      <SECOND_NAME>KHALFAN</SECOND_NAME>
      <THIRD_NAME>GHAILANI</THIRD_NAME>
      <UN_LIST_TYPE>Al-Qaida</UN_LIST_TYPE>
      <REFERENCE_NUMBER>QDi.028</REFERENCE_NUMBER>
      <LISTED_ON>2001-01-01</LISTED_ON>
      <INDIVIDUAL_ALIAS>
        <QUALITY>Good</QUALITY>
        <ALIAS_NAME>Bakr, Abu</ALIAS_NAME>
      </INDIVIDUAL_ALIAS>
    </INDIVIDUAL>
  </INDIVIDUALS>
</CONSOLIDATED_LIST>`;

const list = parseConsolidatedXml(xml);

test("Latin Abu Bakr al-Baghdadi still recalls the listed parenthetical alias at default minScore", () => {
  // Document the destructive strip: Latin inside (...) disappears.
  assert.equal(
    normalizeName(latinInParens).includes("baghdadi"),
    false,
    "fixture assumes parenthetical Latin is stripped today"
  );

  assert.ok(
    nameSimilarity("Abu Bakr al-Baghdadi", latinInParens) >= 80,
    `sim=${nameSimilarity("Abu Bakr al-Baghdadi", latinInParens)}`
  );

  const res = searchConsolidatedList(list, { name: "Abu Bakr al-Baghdadi" });
  const hit = res.matches.find((m) => m.referenceNumber === "QDi.299");
  assert.ok(
    hit && hit.score >= 80,
    `expected QDi.299 >=80 but got score=${hit?.score ?? "none"} top=${res.matches[0] && `${res.matches[0].referenceNumber}:${res.matches[0].score}:${res.matches[0].matchedName}`}`
  );
});
