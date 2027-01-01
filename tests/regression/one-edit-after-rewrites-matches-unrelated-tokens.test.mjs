/**
 * BUG: After digraph rewrites (kh/gh→g, ay→ai, double-letter collapse, …),
 * unrelated tokens become a single Levenshtein edit apart and count as a
 * strong boost-grade match. Innocent two-token queries then clear minScore 80.
 *
 * Live evidence (dateGenerated 2027-01-01T00:00:07.124Z):
 *   "Hassan Rahman" → TAi.096 "MOHAMMAD HASAN RAHMANI" score 95
 *     (hassan≈hasan via table; rahman≈rahmani is one insert)
 *   "Omar Karim" → QDi.323 alias "Omar Gharib" score 98
 *     (karim→garim, gharib→garib after gh→g; then one edit m↔b)
 *   "Omar Rahman" → QDi.334 "… UMAYR …" score 95
 *     (omar→umar, umayr→umair; then one insert)
 *
 * Likely location: src/transliteration.ts rewrite rules + src/search.ts
 * tokenPairMatch() 1-edit gate on canonical forms.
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
      <FIRST_NAME>MOHAMMAD</FIRST_NAME>
      <SECOND_NAME>HASAN</SECOND_NAME>
      <THIRD_NAME>RAHMANI</THIRD_NAME>
      <UN_LIST_TYPE>Taliban</UN_LIST_TYPE>
      <REFERENCE_NUMBER>TAi.096</REFERENCE_NUMBER>
      <LISTED_ON>2001-01-01</LISTED_ON>
    </INDIVIDUAL>
    <INDIVIDUAL>
      <DATAID>2</DATAID>
      <FIRST_NAME>SAID</FIRST_NAME>
      <SECOND_NAME>ARIF</SECOND_NAME>
      <UN_LIST_TYPE>Al-Qaida</UN_LIST_TYPE>
      <REFERENCE_NUMBER>QDi.323</REFERENCE_NUMBER>
      <LISTED_ON>2014-01-01</LISTED_ON>
      <INDIVIDUAL_ALIAS>
        <QUALITY>Good</QUALITY>
        <ALIAS_NAME>Omar Gharib</ALIAS_NAME>
      </INDIVIDUAL_ALIAS>
    </INDIVIDUAL>
    <INDIVIDUAL>
      <DATAID>3</DATAID>
      <FIRST_NAME>ABD</FIRST_NAME>
      <SECOND_NAME>AL-RAHMAN</SECOND_NAME>
      <THIRD_NAME>BIN</THIRD_NAME>
      <FOURTH_NAME>UMAYR</FOURTH_NAME>
      <FIFTH_NAME>AL-NUAYMI</FIFTH_NAME>
      <UN_LIST_TYPE>Al-Qaida</UN_LIST_TYPE>
      <REFERENCE_NUMBER>QDi.334</REFERENCE_NUMBER>
      <LISTED_ON>2014-01-01</LISTED_ON>
    </INDIVIDUAL>
  </INDIVIDUALS>
</CONSOLIDATED_LIST>`;

const list = parseConsolidatedXml(xml);

test("one-edit after transliteration rewrites does not clear default minScore for unrelated names", () => {
  const cases = [
    ["Hassan Rahman", "TAi.096"],
    ["Omar Karim", "QDi.323"],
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
  assert.ok(nameSimilarity("Hassan Rahman", "MOHAMMAD HASAN RAHMANI") < 80);
  assert.ok(nameSimilarity("Omar Karim", "Omar Gharib") < 80);
  assert.ok(canonicalizeNameToken("rahman") !== canonicalizeNameToken("rahmani"));
});

test("short five-letter tokens that differ by one edit stay below a strong pair score", () => {
  // After canonicalize, these are still one edit and currently score as strong.
  assert.ok(nameSimilarity("Hasan Zz", "Hasin Zz") < 80, `Hasan/Hasin=${nameSimilarity("Hasan Zz", "Hasin Zz")}`);
  assert.ok(nameSimilarity("Saleh Zz", "Salem Zz") < 80, `Saleh/Salem=${nameSimilarity("Saleh Zz", "Salem Zz")}`);
  assert.ok(nameSimilarity("Karim Zz", "Karem Zz") < 80, `Karim/Karem=${nameSimilarity("Karim Zz", "Karem Zz")}`);
});
