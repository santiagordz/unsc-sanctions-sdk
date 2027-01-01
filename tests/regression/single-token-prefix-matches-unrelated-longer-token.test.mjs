/**
 * BUG: A single-token query whose every token is a strong match gets the
 * containment boost (>=95), including when the "match" is only a prefix or a
 * near-string of an unrelated longer token. That clears the default minScore
 * against records that do not contain the queried name.
 *
 * Live examples (dateGenerated 2027-01-01T00:00:07.124Z):
 *   "Ming" -> KPe.001 "KOREA MINING DEVELOPMENT TRADING CORPORATION" score 95
 *   "Luis" -> CDi.047 "MUHAMMED LUMISA" score 95
 *   "Martinez" -> KPe.070 "PHYONGCHON SHIPPING & MARINE" score 95
 *   "John" -> HTi.002 "JOHNSON ANDRE" score 95
 *
 * Likely location: src/search.ts tokenPairSimilarity prefix rule plus the
 * queryCoverage===1 containment boost in nameSimilarity().
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseConsolidatedXml, searchConsolidatedList } from "../../dist/index.js";

const xml = `<?xml version="1.0"?>
<CONSOLIDATED_LIST dateGenerated="2026-01-01T00:00:00Z">
  <INDIVIDUALS>
    <INDIVIDUAL>
      <DATAID>1</DATAID>
      <FIRST_NAME>JOHNSON</FIRST_NAME>
      <SECOND_NAME>ANDRE</SECOND_NAME>
      <UN_LIST_TYPE>Haiti</UN_LIST_TYPE>
      <REFERENCE_NUMBER>HTi.002</REFERENCE_NUMBER>
      <LISTED_ON>2020-01-01</LISTED_ON>
    </INDIVIDUAL>
    <INDIVIDUAL>
      <DATAID>2</DATAID>
      <FIRST_NAME>MUHAMMED</FIRST_NAME>
      <SECOND_NAME>LUMISA</SECOND_NAME>
      <UN_LIST_TYPE>DRC</UN_LIST_TYPE>
      <REFERENCE_NUMBER>CDi.047</REFERENCE_NUMBER>
      <LISTED_ON>2020-01-01</LISTED_ON>
    </INDIVIDUAL>
  </INDIVIDUALS>
  <ENTITIES>
    <ENTITY>
      <DATAID>3</DATAID>
      <FIRST_NAME>KOREA MINING DEVELOPMENT TRADING CORPORATION</FIRST_NAME>
      <UN_LIST_TYPE>DPRK</UN_LIST_TYPE>
      <REFERENCE_NUMBER>KPe.001</REFERENCE_NUMBER>
      <LISTED_ON>2020-01-01</LISTED_ON>
    </ENTITY>
    <ENTITY>
      <DATAID>4</DATAID>
      <FIRST_NAME>PHYONGCHON SHIPPING &amp; MARINE</FIRST_NAME>
      <UN_LIST_TYPE>DPRK</UN_LIST_TYPE>
      <REFERENCE_NUMBER>KPe.070</REFERENCE_NUMBER>
      <LISTED_ON>2020-01-01</LISTED_ON>
    </ENTITY>
  </ENTITIES>
</CONSOLIDATED_LIST>`;

const list = parseConsolidatedXml(xml);

test("single-token queries do not match unrelated longer tokens at default minScore", () => {
  const cases = [
    ["Ming", "KPe.001"],
    ["Luis", "CDi.047"],
    ["Martinez", "KPe.070"],
    ["John", "HTi.002"],
  ];
  for (const [name, ref] of cases) {
    const res = searchConsolidatedList(list, { name });
    const hit = res.matches.find((m) => m.referenceNumber === ref);
    assert.equal(
      hit,
      undefined,
      `expected no default match for ${JSON.stringify(name)} against ${ref} but got score=${hit?.score} matched=${hit?.matchedName}`
    );
  }
});
