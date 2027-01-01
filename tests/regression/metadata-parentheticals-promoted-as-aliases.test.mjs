/**
 * BUG: Trailing parentheticals that are location / list notes — not name
 * aliases — are promoted to standalone matchable forms. An innocent query of
 * that note then scores 100 against the entity.
 *
 * Live evidence (dateGenerated 2027-01-01T00:00:07.124Z):
 *   QDe.153 "HANIFA MONEY EXCHANGE OFFICE (BRANCH LOCATED IN ALBU KAMAL, SYRIAN ARAB REPUBLIC)"
 *     search({ name: "BRANCH LOCATED IN ALBU KAMAL, SYRIAN ARAB REPUBLIC" }) → score 100
 *   QDe.116 "AL-HARAMAIN FOUNDATION (UNION OF THE COMOROS)"
 *     search({ name: "UNION OF THE COMOROS" }) → score 100
 *
 * Genuine name aliases in parentheses (e.g. Abu Bakr al-Baghdadi) should still
 * be promoted; metadata / place notes should not.
 *
 * Likely location: src/search.ts expandParentheticalNameForms() /
 * isMetadataParenthetical() (BRANCH / country-only trailers not classified).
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
  <ENTITIES>
    <ENTITY>
      <DATAID>1</DATAID>
      <FIRST_NAME>HANIFA MONEY EXCHANGE OFFICE (BRANCH LOCATED IN ALBU KAMAL, SYRIAN ARAB REPUBLIC)</FIRST_NAME>
      <UN_LIST_TYPE>Al-Qaida</UN_LIST_TYPE>
      <REFERENCE_NUMBER>QDe.153</REFERENCE_NUMBER>
      <LISTED_ON>2014-01-01</LISTED_ON>
    </ENTITY>
    <ENTITY>
      <DATAID>2</DATAID>
      <FIRST_NAME>AL-HARAMAIN FOUNDATION (UNION OF THE COMOROS)</FIRST_NAME>
      <UN_LIST_TYPE>Al-Qaida</UN_LIST_TYPE>
      <REFERENCE_NUMBER>QDe.116</REFERENCE_NUMBER>
      <LISTED_ON>2004-01-01</LISTED_ON>
    </ENTITY>
    <ENTITY>
      <DATAID>3</DATAID>
      <FIRST_NAME>LEADER (HONG KONG) INTERNATIONAL</FIRST_NAME>
      <UN_LIST_TYPE>DPRK</UN_LIST_TYPE>
      <REFERENCE_NUMBER>KPe.017</REFERENCE_NUMBER>
      <LISTED_ON>2017-01-01</LISTED_ON>
    </ENTITY>
  </ENTITIES>
</CONSOLIDATED_LIST>`;

const list = parseConsolidatedXml(xml);

test("location and branch parenthetical notes are not promoted to default-minScore aliases", () => {
  const branch =
    "BRANCH LOCATED IN ALBU KAMAL, SYRIAN ARAB REPUBLIC";
  assert.ok(
    nameSimilarity(branch, "HANIFA MONEY EXCHANGE OFFICE (BRANCH LOCATED IN ALBU KAMAL, SYRIAN ARAB REPUBLIC)") < 80,
    `branch note sim=${nameSimilarity(branch, "HANIFA MONEY EXCHANGE OFFICE (BRANCH LOCATED IN ALBU KAMAL, SYRIAN ARAB REPUBLIC)")}`
  );
  assert.equal(searchConsolidatedList(list, { name: branch }).total, 0);

  assert.ok(
    nameSimilarity("UNION OF THE COMOROS", "AL-HARAMAIN FOUNDATION (UNION OF THE COMOROS)") < 80,
    `comoros sim=${nameSimilarity("UNION OF THE COMOROS", "AL-HARAMAIN FOUNDATION (UNION OF THE COMOROS)")}`
  );
  assert.equal(searchConsolidatedList(list, { name: "UNION OF THE COMOROS" }).total, 0);

  // Mid-name qualifier stays unpromoted (already intended).
  assert.ok(nameSimilarity("Hong Kong", "LEADER (HONG KONG) INTERNATIONAL") < 80);
});
