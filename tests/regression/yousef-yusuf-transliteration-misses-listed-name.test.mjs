/**
 * BUG: Off-table Yousef/Yusuf (and Youssef/Yusuf) no longer share a boost-grade
 * form. Digraph rewrites yield canonical `iusef` vs `iusuf`; original-form
 * 1-edit is too weak (0.72) to clear minScore 80 alone, and canonical 1-edit
 * is no longer boost-grade.
 *
 * Live evidence (dateGenerated 2027-01-01T00:00:07.124Z):
 *   "Hani Yousef Al-Sebai" → QDi.198 score 100 (exact listed spelling)
 *   "Hani Youssef Al-Sebai" → QDi.198 score 99 (Youssef→iusef == Yousef)
 *   "Hani Yusuf Al-Sebai"  → total 0 (Yusuf→iusuf ≠ iusef)
 *
 * Likely location: src/transliteration.ts (missing Yusuf synonym / rewrite
 * that collapses yousef↔yusuf) and/or src/search.ts tokenPairMatch() which
 * no longer treats canonical 1-edit as boost-grade.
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
      <FIRST_NAME>HANI</FIRST_NAME>
      <SECOND_NAME>YOUSEF</SECOND_NAME>
      <THIRD_NAME>AL-SEBAI</THIRD_NAME>
      <UN_LIST_TYPE>Al-Qaida</UN_LIST_TYPE>
      <REFERENCE_NUMBER>QDi.198</REFERENCE_NUMBER>
      <LISTED_ON>2005-01-01</LISTED_ON>
    </INDIVIDUAL>
  </INDIVIDUALS>
</CONSOLIDATED_LIST>`;

const list = parseConsolidatedXml(xml);

test("Yusuf spelling still recalls listed Yousef multi-token names at default minScore", () => {
  const res = searchConsolidatedList(list, { name: "Hani Yusuf Al-Sebai" });
  const hit = res.matches.find((m) => m.referenceNumber === "QDi.198");
  assert.ok(
    hit && hit.score >= 80,
    `expected QDi.198 >=80 for Yusuf spelling but got score=${hit?.score ?? "none"} total=${res.total} (canon yousef=${canonicalizeNameToken("yousef")} yusuf=${canonicalizeNameToken("yusuf")})`
  );
  assert.ok(nameSimilarity("Hani Yusuf Al-Sebai", "HANI YOUSEF AL-SEBAI") >= 80);
});
