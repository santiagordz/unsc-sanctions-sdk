/**
 * BUG: After bidirectional coverage gating, some innocent two-token names still
 * score >= 80 against unrelated listed aliases via fuzzy token matching
 * (e.g. "johnson"≈"john", "kwame"≈"kamel", "maria garcia"≈"omari").
 * Verified on the live feed dateGenerated 2027-01-01T00:00:07.124Z and reproduced
 * with a local fixture.
 * Likely location: src/search.ts nameSimilarity() tokenScore/stringSimilarity
 * still awards high scores when one query token fuzzily matches a short alias.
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
      <FIRST_NAME>KAMAL</FIRST_NAME>
      <SECOND_NAME>HAMRAOUI</SECOND_NAME>
      <UN_LIST_TYPE>Al-Qaida</UN_LIST_TYPE>
      <REFERENCE_NUMBER>QDi.140</REFERENCE_NUMBER>
      <LISTED_ON>2014-01-01</LISTED_ON>
      <INDIVIDUAL_ALIAS>
        <QUALITY>Low</QUALITY>
        <ALIAS_NAME>Kamel</ALIAS_NAME>
      </INDIVIDUAL_ALIAS>
    </INDIVIDUAL>
    <INDIVIDUAL>
      <DATAID>3</DATAID>
      <FIRST_NAME>DIEUDONNE</FIRST_NAME>
      <SECOND_NAME>OZIA</SECOND_NAME>
      <UN_LIST_TYPE>DRC</UN_LIST_TYPE>
      <REFERENCE_NUMBER>CDi.027</REFERENCE_NUMBER>
      <LISTED_ON>2014-01-01</LISTED_ON>
      <INDIVIDUAL_ALIAS>
        <QUALITY>Low</QUALITY>
        <ALIAS_NAME>Omari</ALIAS_NAME>
      </INDIVIDUAL_ALIAS>
    </INDIVIDUAL>
    <INDIVIDUAL>
      <DATAID>4</DATAID>
      <FIRST_NAME>MARIAL</FIRST_NAME>
      <SECOND_NAME>CHANUONG</SECOND_NAME>
      <UN_LIST_TYPE>SouthSudan</UN_LIST_TYPE>
      <REFERENCE_NUMBER>SSi.005</REFERENCE_NUMBER>
      <LISTED_ON>2014-01-01</LISTED_ON>
      <INDIVIDUAL_ALIAS>
        <QUALITY>Low</QUALITY>
        <ALIAS_NAME>Marial Chinuong</ALIAS_NAME>
      </INDIVIDUAL_ALIAS>
    </INDIVIDUAL>
  </INDIVIDUALS>
</CONSOLIDATED_LIST>`;

const list = parseConsolidatedXml(xml);

test("innocent multi-token names do not match unrelated short aliases at default minScore", () => {
  for (const name of ["John Johnson", "Kwame Mensah", "Maria Garcia"]) {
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
