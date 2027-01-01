/**
 * Verified Round 7 behavior: expanded transliteration table (Yusuf/Said/…),
 * single-word cap counts pre-join written words (articles + corporate only),
 * so Abu Omar (two words) can clear 80 while Al Omar / ABZAR CO stay ≤79.
 * Round 6 Catador files stay intact except the justified Abu Omar expectation.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseConsolidatedXml,
  searchConsolidatedList,
  nameSimilarity,
  canonicalizeNameToken,
} from "../../dist/index.js";

const list = parseConsolidatedXml(`<?xml version="1.0"?>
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
    <INDIVIDUAL>
      <DATAID>2</DATAID>
      <FIRST_NAME>IBRAHIM</FIRST_NAME>
      <SECOND_NAME>SAEED</SECOND_NAME>
      <THIRD_NAME>SALIM</THIRD_NAME>
      <FOURTH_NAME>JADHRAN</FOURTH_NAME>
      <UN_LIST_TYPE>Libya</UN_LIST_TYPE>
      <REFERENCE_NUMBER>LYi.027</REFERENCE_NUMBER>
      <LISTED_ON>2011-01-01</LISTED_ON>
    </INDIVIDUAL>
    <INDIVIDUAL>
      <DATAID>3</DATAID>
      <FIRST_NAME>ABU</FIRST_NAME>
      <SECOND_NAME>OMAR</SECOND_NAME>
      <UN_LIST_TYPE>Al-Qaida</UN_LIST_TYPE>
      <REFERENCE_NUMBER>QDi.OMAR</REFERENCE_NUMBER>
      <LISTED_ON>2010-01-01</LISTED_ON>
    </INDIVIDUAL>
  </INDIVIDUALS>
  <ENTITIES>
    <ENTITY>
      <DATAID>10</DATAID>
      <FIRST_NAME>ABZAR BORESH KAVEH CO. (BK CO.)</FIRST_NAME>
      <UN_LIST_TYPE>Iran</UN_LIST_TYPE>
      <REFERENCE_NUMBER>IRe.002</REFERENCE_NUMBER>
      <LISTED_ON>2008-01-01</LISTED_ON>
    </ENTITY>
  </ENTITIES>
</CONSOLIDATED_LIST>`);

test("new table entries recall: Yusuf/Yousef and Said/Sayed/Saeed", () => {
  assert.equal(canonicalizeNameToken("yusuf"), canonicalizeNameToken("yousef"));
  assert.equal(canonicalizeNameToken("said"), canonicalizeNameToken("sayed"));
  assert.ok(nameSimilarity("Hani Yusuf Al-Sebai", "HANI YOUSEF AL-SEBAI") >= 80);
  assert.ok(nameSimilarity("Ibrahim Sayed Salim Jadhran", "IBRAHIM SAEED SALIM JADHRAN") >= 80);
  assert.ok(searchConsolidatedList(list, { name: "Hani Yusuf Al-Sebai" }).total >= 1);
  assert.ok(searchConsolidatedList(list, { name: "Ibrahim Sayed Salim Jadhran" }).total >= 1);
});

test("single-written-word cap: Al X and corporate suffix forms stay ≤79", () => {
  assert.equal(nameSimilarity("Al Omar", "Al Omar"), 79);
  assert.equal(nameSimilarity("Omar", "Omar"), 79);
  assert.equal(nameSimilarity("ABZAR CO", "ABZAR CO"), 79);
  assert.equal(searchConsolidatedList(list, { name: "Al Omar" }).total, 0);
  assert.equal(searchConsolidatedList(list, { name: "ABZAR CO" }).total, 0);
});

test("Abu Omar two written words clear minScore against exact ABU OMAR", () => {
  assert.ok(nameSimilarity("Abu Omar", "ABU OMAR") >= 80);
  assert.ok(
    searchConsolidatedList(list, { name: "Abu Omar" }).matches.some(
      (m) => m.referenceNumber === "QDi.OMAR" && m.score >= 80
    )
  );
});

test("expanded-table innocent pairs without both listed tokens stay below 80", () => {
  // Pairwise against unrelated two-token strings — table equivalence alone must not boost.
  assert.ok(nameSimilarity("Osman Ali", "Usman Khan") < 80);
  assert.ok(nameSimilarity("Ismael Torres", "Ismail Garcia") < 80);
  assert.ok(nameSimilarity("Othman Smith", "Usman Ali") < 80);
  assert.ok(nameSimilarity("Daoud Karim", "Dawood Hassan") < 80);
  assert.ok(nameSimilarity("Mariam Lopez", "Maryam Hassan") < 80);
});

test("exact/canonical Abu kunyas still match; table synonyms for Mohammed/Muhammad", () => {
  assert.ok(nameSimilarity("Abu Mohammed", "Abu Muhammad") >= 80);
  assert.ok(nameSimilarity("Abu Hassan", "Abu Hasan") >= 80);
  assert.ok(nameSimilarity("Abu Bakr", "Abubakar") >= 80);
});
