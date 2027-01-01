/**
 * BUG: "Mohammed" and "Muhammad" are common transliterations of the same given
 * name, but the redesign treats them as unrelated tokens (similarity 0 because
 * the pair is below the 0.9 strong-match floor). A listed primary written
 * MUHAMMAD therefore misses the Mohammed spelling that compliance users type.
 *
 * Example: nameSimilarity("Mohammed Hamza Zubaidi", "MUHAMMAD HAMZA ZUBAIDI")
 * is 67 after the redesign and was 95 before it. Live record IQi.009 is listed
 * as MUHAMMAD HAMZA ZUBAIDI.
 *
 * Likely location: src/search.ts tokenPairSimilarity / STRONG_TOKEN_SIM.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseConsolidatedXml, searchConsolidatedList } from "../../dist/index.js";

const xml = `<?xml version="1.0"?>
<CONSOLIDATED_LIST dateGenerated="2026-01-01T00:00:00Z">
  <INDIVIDUALS>
    <INDIVIDUAL>
      <DATAID>9001</DATAID>
      <FIRST_NAME>MUHAMMAD</FIRST_NAME>
      <SECOND_NAME>HAMZA</SECOND_NAME>
      <THIRD_NAME>ZUBAIDI</THIRD_NAME>
      <UN_LIST_TYPE>Iraq</UN_LIST_TYPE>
      <REFERENCE_NUMBER>IQi.009</REFERENCE_NUMBER>
      <LISTED_ON>2003-01-01</LISTED_ON>
    </INDIVIDUAL>
  </INDIVIDUALS>
</CONSOLIDATED_LIST>`;

const list = parseConsolidatedXml(xml);

test("Mohammed Hamza Zubaidi still matches listed MUHAMMAD HAMZA ZUBAIDI at default minScore", () => {
  const res = searchConsolidatedList(list, { name: "Mohammed Hamza Zubaidi" });
  const hit = res.matches.find((m) => m.referenceNumber === "IQi.009");
  assert.ok(
    hit && hit.score >= 80,
    `expected IQi.009 >=80 for Mohammed transliteration but got score=${hit?.score ?? "none"} total=${res.total}`
  );
});
