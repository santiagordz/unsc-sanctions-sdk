/**
 * Loose punctuation on corporate suffixes must not change scores.
 * Live IRe.002 is listed as "ABZAR BORESH KAVEH CO. (BK CO.)"; queries typed
 * as "ABZAR CO.)", "ABZAR CO.", "ABZAR CO", or "Abzar Co" must normalize and
 * score identically (single content token "abzar" after dropping CO, capped
 * by the product rule when compared to a short ABZAR CO form).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseConsolidatedXml,
  searchConsolidatedList,
  nameSimilarity,
  normalizeName,
} from "../../dist/index.js";

const xml = `<?xml version="1.0"?>
<CONSOLIDATED_LIST dateGenerated="2026-01-01T00:00:00Z">
  <ENTITIES>
    <ENTITY>
      <DATAID>1</DATAID>
      <FIRST_NAME>ABZAR BORESH KAVEH CO. (BK CO.)</FIRST_NAME>
      <UN_LIST_TYPE>Iran</UN_LIST_TYPE>
      <REFERENCE_NUMBER>IRe.002</REFERENCE_NUMBER>
      <LISTED_ON>2008-01-01</LISTED_ON>
    </ENTITY>
  </ENTITIES>
</CONSOLIDATED_LIST>`;

const list = parseConsolidatedXml(xml);
const listed = "ABZAR BORESH KAVEH CO. (BK CO.)";
const variants = ["ABZAR CO.)", "ABZAR CO.", "ABZAR CO", "Abzar Co"];

test("ABZAR punctuation variants normalize to the same string", () => {
  const norms = variants.map((q) => normalizeName(q));
  assert.equal(normalizeName(listed), "abzar boresh kaveh co");
  for (const n of norms) assert.equal(n, "abzar co");
});

test("ABZAR punctuation variants score identically against IRe.002 and each other", () => {
  const againstListed = variants.map((q) => nameSimilarity(q, listed));
  assert.ok(
    againstListed.every((s) => s === againstListed[0]),
    `expected identical scores against listed name, got ${JSON.stringify(Object.fromEntries(variants.map((q, i) => [q, againstListed[i]])))}`
  );

  const againstShort = variants.map((q) => nameSimilarity(q, "ABZAR CO"));
  assert.ok(
    againstShort.every((s) => s === againstShort[0]),
    `expected identical scores against ABZAR CO, got ${JSON.stringify(againstShort)}`
  );
  // Single content token after dropping CO — product rule cap, decided by product owner.
  assert.equal(againstShort[0], 79);

  for (const q of variants) {
    const res = searchConsolidatedList(list, { name: q, minScore: 0, limit: 3 });
    const hit = res.matches.find((m) => m.referenceNumber === "IRe.002");
    assert.ok(hit, `missing IRe.002 for ${JSON.stringify(q)}`);
    assert.equal(hit.score, againstListed[0], `search score drift for ${JSON.stringify(q)}`);
  }
});
