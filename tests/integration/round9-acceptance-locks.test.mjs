/**
 * Verified Round 9 behavior: Bin/Ibn + bare name stay ≤79; kinship full-alias
 * matches can clear 80; parenthetical Latin aliases (Baghdadi) recall; single
 * content-word cap holds; Hong Kong mid-name qualifier is not a standalone alias.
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
    <INDIVIDUAL>
      <DATAID>2</DATAID>
      <FIRST_NAME>ABU</FIRST_NAME>
      <SECOND_NAME>OMAR</SECOND_NAME>
      <UN_LIST_TYPE>Al-Qaida</UN_LIST_TYPE>
      <REFERENCE_NUMBER>QDi.OMAR</REFERENCE_NUMBER>
      <LISTED_ON>2010-01-01</LISTED_ON>
    </INDIVIDUAL>
    <INDIVIDUAL>
      <DATAID>3</DATAID>
      <FIRST_NAME>IBRAHIM</FIRST_NAME>
      <SECOND_NAME>AWWAD</SECOND_NAME>
      <UN_LIST_TYPE>Al-Qaida</UN_LIST_TYPE>
      <REFERENCE_NUMBER>QDi.299</REFERENCE_NUMBER>
      <LISTED_ON>2011-01-01</LISTED_ON>
      <INDIVIDUAL_ALIAS>
        <QUALITY>Good</QUALITY>
        <ALIAS_NAME>أبو بكر البغدادي الحسيني القريشي (Abu Bakr al-Baghdadi al-Husayni al-Quraishi; Abu Bakr al-Baghdadi)</ALIAS_NAME>
      </INDIVIDUAL_ALIAS>
    </INDIVIDUAL>
  </INDIVIDUALS>
  <ENTITIES>
    <ENTITY>
      <DATAID>10</DATAID>
      <FIRST_NAME>LEADER (HONG KONG) INTERNATIONAL</FIRST_NAME>
      <UN_LIST_TYPE>DPRK</UN_LIST_TYPE>
      <REFERENCE_NUMBER>KPe.017</REFERENCE_NUMBER>
      <LISTED_ON>2017-01-01</LISTED_ON>
    </ENTITY>
    <ENTITY>
      <DATAID>11</DATAID>
      <FIRST_NAME>ABZAR BORESH KAVEH CO. (BK CO.)</FIRST_NAME>
      <UN_LIST_TYPE>Iran</UN_LIST_TYPE>
      <REFERENCE_NUMBER>IRe.002</REFERENCE_NUMBER>
      <LISTED_ON>2008-01-01</LISTED_ON>
    </ENTITY>
    <ENTITY>
      <DATAID>12</DATAID>
      <FIRST_NAME>EL PARA (COMBAT NAME)</FIRST_NAME>
      <UN_LIST_TYPE>Al-Qaida</UN_LIST_TYPE>
      <REFERENCE_NUMBER>QDi.152</REFERENCE_NUMBER>
      <LISTED_ON>2003-01-01</LISTED_ON>
    </ENTITY>
    <ENTITY>
      <DATAID>13</DATAID>
      <FIRST_NAME>AL-HARAMAIN FOUNDATION (PAKISTAN)</FIRST_NAME>
      <UN_LIST_TYPE>Al-Qaida</UN_LIST_TYPE>
      <REFERENCE_NUMBER>QDe.104</REFERENCE_NUMBER>
      <LISTED_ON>2004-01-01</LISTED_ON>
    </ENTITY>
  </ENTITIES>
</CONSOLIDATED_LIST>`;

const list = parseConsolidatedXml(xml);

test("Bin/Ibn Hassan stay below 80 against bare Hassan; Abu Omar exact clears", () => {
  assert.ok(nameSimilarity("Bin Hassan", "Hassan") < 80);
  assert.ok(nameSimilarity("Ibn Hassan", "Hassan") < 80);
  assert.ok(nameSimilarity("Abu Hassan", "Hassan") < 80);
  assert.equal(searchConsolidatedList(list, { name: "Bin Hassan" }).total, 0);
  assert.ok(nameSimilarity("Abu Omar", "ABU OMAR") >= 80);
  assert.ok(
    searchConsolidatedList(list, { name: "Abu Omar" }).matches.some(
      (m) => m.referenceNumber === "QDi.OMAR" && m.score >= 80
    )
  );
});

test("parenthetical Latin Baghdadi alias recalls at default minScore", () => {
  const res = searchConsolidatedList(list, { name: "Abu Bakr al-Baghdadi" });
  const hit = res.matches.find((m) => m.referenceNumber === "QDi.299");
  assert.ok(hit && hit.score >= 80, `score=${hit?.score}`);
});

test("mid-name Hong Kong qualifier is not a standalone alias; corporate suffix still capped", () => {
  assert.ok(nameSimilarity("Hong Kong", "LEADER (HONG KONG) INTERNATIONAL") < 80);
  assert.equal(nameSimilarity("ABZAR CO", "ABZAR CO"), 79);
  assert.equal(searchConsolidatedList(list, { name: "ABZAR CO" }).total, 0);
  assert.equal(nameSimilarity("Omar", "Omar"), 79);
});

test("metadata and single-token country parentheticals do not clear default minScore", () => {
  for (const q of [
    "a.k.a.",
    "(a.k.a.)",
    "formerly",
    "(formerly)",
    "born",
    "(born 1951)",
    "passport",
    "combat name",
    "COMBAT NAME",
    "Pakistan",
  ]) {
    assert.equal(
      searchConsolidatedList(list, { name: q }).total,
      0,
      `unexpected hit for ${q}`
    );
  }
});
