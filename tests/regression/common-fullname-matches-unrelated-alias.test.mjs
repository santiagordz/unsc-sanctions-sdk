/**
 * BUG: After short-token false positives were reduced, common two-token names
 * still score >= 80 against unrelated listed aliases. Examples on the live
 * Consolidated List (dateGenerated 2027-01-01T00:00:07.124Z):
 *   "John Smith" -> QDi.406 alias "John" score 89
 *   "Jose Lopez" -> CFi.009 alias "Josef Kony" score 84
 *   "Maria Garcia" -> SSi.005 alias "Marial Chan" score 85
 * Likely location: src/search.ts nameSimilarity() token blend / Jaro-Winkler
 * still allows a matching first token to carry an unrelated query to >= 80.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseConsolidatedXml, searchConsolidatedList } from "../../dist/index.js";

const xml = `<?xml version="1.0"?>
<CONSOLIDATED_LIST dateGenerated="2026-01-01T00:00:00Z">
  <INDIVIDUALS>
    <INDIVIDUAL>
      <DATAID>1</DATAID>
      <FIRST_NAME>MURAD</FIRST_NAME>
      <SECOND_NAME>MARGOSHVIILI</SECOND_NAME>
      <UN_LIST_TYPE>Al-Qaida</UN_LIST_TYPE>
      <REFERENCE_NUMBER>QDi.406</REFERENCE_NUMBER>
      <LISTED_ON>2014-01-01</LISTED_ON>
      <INDIVIDUAL_ALIAS>
        <QUALITY>Low</QUALITY>
        <ALIAS_NAME>John</ALIAS_NAME>
      </INDIVIDUAL_ALIAS>
    </INDIVIDUAL>
    <INDIVIDUAL>
      <DATAID>2</DATAID>
      <FIRST_NAME>JOSEPH</FIRST_NAME>
      <SECOND_NAME>KONY</SECOND_NAME>
      <UN_LIST_TYPE>CAR</UN_LIST_TYPE>
      <REFERENCE_NUMBER>CFi.009</REFERENCE_NUMBER>
      <LISTED_ON>2014-01-01</LISTED_ON>
      <INDIVIDUAL_ALIAS>
        <QUALITY>Good</QUALITY>
        <ALIAS_NAME>Josef Kony</ALIAS_NAME>
      </INDIVIDUAL_ALIAS>
    </INDIVIDUAL>
    <INDIVIDUAL>
      <DATAID>3</DATAID>
      <FIRST_NAME>MARIAL</FIRST_NAME>
      <SECOND_NAME>CHANUONG</SECOND_NAME>
      <UN_LIST_TYPE>SouthSudan</UN_LIST_TYPE>
      <REFERENCE_NUMBER>SSi.005</REFERENCE_NUMBER>
      <LISTED_ON>2014-01-01</LISTED_ON>
      <INDIVIDUAL_ALIAS>
        <QUALITY>Low</QUALITY>
        <ALIAS_NAME>Marial Chan</ALIAS_NAME>
      </INDIVIDUAL_ALIAS>
    </INDIVIDUAL>
  </INDIVIDUALS>
</CONSOLIDATED_LIST>`;

const list = parseConsolidatedXml(xml);

test("common full names do not match unrelated listed aliases at default minScore", () => {
  for (const name of ["John Smith", "Jose Lopez", "Maria Garcia"]) {
    const res = searchConsolidatedList(list, { name });
    assert.equal(
      res.total,
      0,
      `expected no matches for ${JSON.stringify(name)} but got ${res.matches
        .map((m) => `${m.referenceNumber}:${m.score}:${m.matchedName}`)
        .join(", ")}`
    );
  }
});
