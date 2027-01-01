/**
 * BUG: The consonant-skeleton phonetic fold collapses unrelated Arabic/Latin
 * name pairs into the same key (omar≈amor≈amru≈amir, abbas≈absi,
 * hassan≈hosein, salem≈salimi). Innocent two-token queries then clear the
 * default minScore against unrelated listed people.
 *
 * Live evidence (dateGenerated 2027-01-01T00:00:07.124Z):
 *   "Omar Abbas"  -> QDi.361 "AMRU AL-ABSI" score 92
 *   "Hassan Salem" -> IRi.038 "HOSEIN SALIMI" score 92
 *   "Omar Rahman" -> QDi.334 alias "... 'Amir al-Na'imi" score 95
 *
 * Likely location: src/search.ts nameTokenKey() / tokenPairMatch().
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseConsolidatedXml, searchConsolidatedList, nameSimilarity } from "../../dist/index.js";

const xml = `<?xml version="1.0"?>
<CONSOLIDATED_LIST dateGenerated="2026-01-01T00:00:00Z">
  <INDIVIDUALS>
    <INDIVIDUAL>
      <DATAID>1</DATAID>
      <FIRST_NAME>AMRU</FIRST_NAME>
      <SECOND_NAME>AL-ABSI</SECOND_NAME>
      <UN_LIST_TYPE>Al-Qaida</UN_LIST_TYPE>
      <REFERENCE_NUMBER>QDi.361</REFERENCE_NUMBER>
      <LISTED_ON>2016-01-01</LISTED_ON>
    </INDIVIDUAL>
    <INDIVIDUAL>
      <DATAID>2</DATAID>
      <FIRST_NAME>HOSEIN</FIRST_NAME>
      <SECOND_NAME>SALIMI</SECOND_NAME>
      <UN_LIST_TYPE>Iran</UN_LIST_TYPE>
      <REFERENCE_NUMBER>IRi.038</REFERENCE_NUMBER>
      <LISTED_ON>2007-01-01</LISTED_ON>
    </INDIVIDUAL>
    <INDIVIDUAL>
      <DATAID>3</DATAID>
      <FIRST_NAME>ABD</FIRST_NAME>
      <SECOND_NAME>AL-RAHMAN</SECOND_NAME>
      <THIRD_NAME>BIN</THIRD_NAME>
      <FOURTH_NAME>AMIR</FOURTH_NAME>
      <FIFTH_NAME>AL-NAIMI</FIFTH_NAME>
      <UN_LIST_TYPE>Al-Qaida</UN_LIST_TYPE>
      <REFERENCE_NUMBER>QDi.334</REFERENCE_NUMBER>
      <LISTED_ON>2014-01-01</LISTED_ON>
      <INDIVIDUAL_ALIAS>
        <QUALITY>Good</QUALITY>
        <ALIAS_NAME>Abd al-Rahman bin 'Amir al-Na'imi</ALIAS_NAME>
      </INDIVIDUAL_ALIAS>
    </INDIVIDUAL>
  </INDIVIDUALS>
</CONSOLIDATED_LIST>`;

const list = parseConsolidatedXml(xml);

test("innocent Arabic two-token names do not match unrelated phonetic near-strings at default minScore", () => {
  const cases = [
    ["Omar Abbas", "QDi.361"],
    ["Hassan Salem", "IRi.038"],
    ["Omar Rahman", "QDi.334"],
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
  assert.ok(nameSimilarity("Omar Abbas", "AMRU AL-ABSI") < 80);
  assert.ok(nameSimilarity("Hassan Salem", "HOSEIN SALIMI") < 80);
});
