/**
 * BUG: Non-joinable particles (`bin`/`ibn`) are optional for query coverage but
 * still count as a second written word for the ≤79 cap. So "Bin Hassan" /
 * "Ibn Hassan" clear default minScore against a bare listed alias "Hassan",
 * while "Abu Hassan" correctly stays at 67 against bare "Hassan" (abu is
 * joinable and required).
 *
 * Evidence:
 *   nameSimilarity("Bin Hassan", "Hassan") === 99
 *   nameSimilarity("Ibn Hassan", "Hassan") === 99
 *   nameSimilarity("Abu Hassan", "Hassan") === 67
 * Live: search({ name: "Bin Hassan" }) → IQi.061 / QDi.319 alias "Hassan" score 99
 *
 * Likely location: src/search.ts queryCoverageContentIndexes() (only abu is
 * required among particles) vs queryCapContentIndexes() (bin/ibn count as words).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseConsolidatedXml,
  searchConsolidatedList,
  nameSimilarity,
} from "../../dist/index.js";

const xml = `<?xml version="1.0"?>
<CONSOLIDATED_LIST dateGenerated="2026-01-01T00:00:00Z">
  <INDIVIDUALS>
    <INDIVIDUAL>
      <DATAID>1</DATAID>
      <FIRST_NAME>ALI</FIRST_NAME>
      <SECOND_NAME>SADDAM</SECOND_NAME>
      <THIRD_NAME>HUSSEIN</THIRD_NAME>
      <UN_LIST_TYPE>Iraq</UN_LIST_TYPE>
      <REFERENCE_NUMBER>IQi.061</REFERENCE_NUMBER>
      <LISTED_ON>2003-01-01</LISTED_ON>
      <INDIVIDUAL_ALIAS>
        <QUALITY>Good</QUALITY>
        <ALIAS_NAME>Hassan</ALIAS_NAME>
      </INDIVIDUAL_ALIAS>
    </INDIVIDUAL>
  </INDIVIDUALS>
</CONSOLIDATED_LIST>`;

const list = parseConsolidatedXml(xml);

test("Bin/Ibn + name does not clear default minScore against a bare listed name", () => {
  assert.ok(nameSimilarity("Abu Hassan", "Hassan") < 80, "abu control");
  assert.ok(
    nameSimilarity("Bin Hassan", "Hassan") < 80,
    `Bin Hassan/Hassan=${nameSimilarity("Bin Hassan", "Hassan")}`
  );
  assert.ok(
    nameSimilarity("Ibn Hassan", "Hassan") < 80,
    `Ibn Hassan/Hassan=${nameSimilarity("Ibn Hassan", "Hassan")}`
  );
  for (const q of ["Bin Hassan", "Ibn Hassan"]) {
    const res = searchConsolidatedList(list, { name: q });
    const hit = res.matches.find((m) => m.referenceNumber === "IQi.061");
    assert.equal(
      hit,
      undefined,
      `expected no default match for ${JSON.stringify(q)} against bare Hassan but got score=${hit?.score}`
    );
  }
});
