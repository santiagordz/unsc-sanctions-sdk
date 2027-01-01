/**
 * BUG: "Abu Bakr" (two tokens, abu is a particle) and "Abubakar" (one token)
 * are common spellings of the same name, but joining/splitting across the
 * particle boundary is not covered by the synonym table. A query that joins
 * the name can miss the listed two-token form below minScore 80.
 *
 * Evidence on live LYi.007:
 *   search({ name: "Abubakar Yunis Jabir" }) → score 67 against "ABU BAKR YUNIS JABIR"
 *
 * Likely location: src/transliteration.ts (no abu bakr ↔ abubakar mapping) and
 * particle handling in src/search.ts contentTokenIndexes().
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
      <SECOND_NAME>BAKR</SECOND_NAME>
      <THIRD_NAME>YUNIS</THIRD_NAME>
      <FOURTH_NAME>JABIR</FOURTH_NAME>
      <UN_LIST_TYPE>Libya</UN_LIST_TYPE>
      <REFERENCE_NUMBER>LYi.007</REFERENCE_NUMBER>
      <LISTED_ON>2011-01-01</LISTED_ON>
    </INDIVIDUAL>
  </INDIVIDUALS>
</CONSOLIDATED_LIST>`;

const list = parseConsolidatedXml(xml);

test("Abubakar spelling still recalls listed Abu Bakr multi-token names at default minScore", () => {
  const res = searchConsolidatedList(list, { name: "Abubakar Yunis Jabir" });
  const hit = res.matches.find((m) => m.referenceNumber === "LYi.007");
  assert.ok(
    hit && hit.score >= 80,
    `expected LYi.007 >=80 for Abubakar spelling but got score=${hit?.score ?? "none"} total=${res.total}`
  );
  assert.ok(nameSimilarity("Abubakar Yunis Jabir", "ABU BAKR YUNIS JABIR") >= 80);
});
