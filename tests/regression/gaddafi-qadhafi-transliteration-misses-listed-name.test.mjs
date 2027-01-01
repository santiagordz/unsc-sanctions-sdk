/**
 * BUG: "Gaddafi" and "Qadhafi" are common Latin spellings of the same Libyan
 * surname, but the phonetic skeleton keys diverge (gdf vs qdhf) so the pair
 * never counts as a strong token match. Multi-token queries that swap the
 * spelling miss the listed person below minScore 80.
 *
 * Evidence:
 *   nameSimilarity("Hannibal Gaddafi", "HANNIBAL MUAMMAR QADHAFI") = 40
 *   nameSimilarity("Hannibal Qadhafi", "HANNIBAL MUAMMAR QADHAFI") = 95
 * Live LYi.010 / LYi.011 similarly stay under 80 for the Gaddafi spelling.
 *
 * Likely location: src/search.ts nameTokenKey().
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseConsolidatedXml, searchConsolidatedList, nameSimilarity } from "../../dist/index.js";

const xml = `<?xml version="1.0"?>
<CONSOLIDATED_LIST dateGenerated="2026-01-01T00:00:00Z">
  <INDIVIDUALS>
    <INDIVIDUAL>
      <DATAID>1</DATAID>
      <FIRST_NAME>HANNIBAL</FIRST_NAME>
      <SECOND_NAME>MUAMMAR</SECOND_NAME>
      <THIRD_NAME>QADHAFI</THIRD_NAME>
      <UN_LIST_TYPE>Libya</UN_LIST_TYPE>
      <REFERENCE_NUMBER>LYi.010</REFERENCE_NUMBER>
      <LISTED_ON>2011-01-01</LISTED_ON>
    </INDIVIDUAL>
  </INDIVIDUALS>
</CONSOLIDATED_LIST>`;

const list = parseConsolidatedXml(xml);

test("Gaddafi spelling still matches listed Qadhafi multi-token names at default minScore", () => {
  const res = searchConsolidatedList(list, { name: "Hannibal Gaddafi" });
  const hit = res.matches.find((m) => m.referenceNumber === "LYi.010");
  assert.ok(
    hit && hit.score >= 80,
    `expected LYi.010 >=80 for Gaddafi spelling but got score=${hit?.score ?? "none"} total=${res.total}`
  );
  assert.ok(nameSimilarity("Hannibal Gaddafi", "HANNIBAL MUAMMAR QADHAFI") >= 80);
});
