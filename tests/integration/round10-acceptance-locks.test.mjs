/**
 * Verified Round 10 behavior: metadata/country/branch parentheticals stay
 * unpromoted; Baghdadi + ISIL-K still recall; place/metadata innocents stay
 * under default minScore. Also locks the observed hyphen/acronym token-split
 * behavior (ISIL-K clears 80; ADF / Al-Shabaab stay capped) without deciding
 * product policy.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseConsolidatedXml,
  searchConsolidatedList,
  nameSimilarity,
  normalizeName,
  expandParentheticalNameForms,
  classifyParentheticalSegment,
} from "../../dist/index.js";

const xml = `<?xml version="1.0"?>
<CONSOLIDATED_LIST dateGenerated="2026-01-01T00:00:00Z">
  <INDIVIDUALS>
    <INDIVIDUAL>
      <DATAID>1</DATAID>
      <FIRST_NAME>IBRAHIM</FIRST_NAME>
      <SECOND_NAME>AWWAD</SECOND_NAME>
      <UN_LIST_TYPE>Al-Qaida</UN_LIST_TYPE>
      <REFERENCE_NUMBER>QDi.299</REFERENCE_NUMBER>
      <LISTED_ON>2011-01-01</LISTED_ON>
      <INDIVIDUAL_ALIAS>
        <QUALITY>Good</QUALITY>
        <ALIAS_NAME>أبو بكر البغدادي الحسيني القريشي (Abu Bakr al-Baghdadi al-Husayni al-Quraishi; Abu Bakr al-Baghdadi)</ALIAS_NAME>
      </INDIVIDUAL_ALIAS>
      <INDIVIDUAL_ALIAS>
        <QUALITY>Good</QUALITY>
        <ALIAS_NAME>Hilarion Santos, III (third)</ALIAS_NAME>
      </INDIVIDUAL_ALIAS>
    </INDIVIDUAL>
  </INDIVIDUALS>
  <ENTITIES>
    <ENTITY>
      <DATAID>10</DATAID>
      <FIRST_NAME>HANIFA MONEY EXCHANGE OFFICE (BRANCH LOCATED IN ALBU KAMAL, SYRIAN ARAB REPUBLIC)</FIRST_NAME>
      <UN_LIST_TYPE>Al-Qaida</UN_LIST_TYPE>
      <REFERENCE_NUMBER>QDe.153</REFERENCE_NUMBER>
      <LISTED_ON>2014-01-01</LISTED_ON>
    </ENTITY>
    <ENTITY>
      <DATAID>11</DATAID>
      <FIRST_NAME>AL-HARAMAIN FOUNDATION (UNION OF THE COMOROS)</FIRST_NAME>
      <UN_LIST_TYPE>Al-Qaida</UN_LIST_TYPE>
      <REFERENCE_NUMBER>QDe.116</REFERENCE_NUMBER>
      <LISTED_ON>2004-01-01</LISTED_ON>
    </ENTITY>
    <ENTITY>
      <DATAID>12</DATAID>
      <FIRST_NAME>AL-HARAMAIN FOUNDATION (PAKISTAN)</FIRST_NAME>
      <UN_LIST_TYPE>Al-Qaida</UN_LIST_TYPE>
      <REFERENCE_NUMBER>QDe.104</REFERENCE_NUMBER>
      <LISTED_ON>2004-01-01</LISTED_ON>
    </ENTITY>
    <ENTITY>
      <DATAID>13</DATAID>
      <FIRST_NAME>ISLAMIC STATE IN IRAQ AND THE LEVANT - KHORASAN (ISIL-K)</FIRST_NAME>
      <UN_LIST_TYPE>Al-Qaida</UN_LIST_TYPE>
      <REFERENCE_NUMBER>QDe.161</REFERENCE_NUMBER>
      <LISTED_ON>2019-01-01</LISTED_ON>
    </ENTITY>
    <ENTITY>
      <DATAID>14</DATAID>
      <FIRST_NAME>ADF</FIRST_NAME>
      <UN_LIST_TYPE>DRC</UN_LIST_TYPE>
      <REFERENCE_NUMBER>CDe.001</REFERENCE_NUMBER>
      <LISTED_ON>2014-01-01</LISTED_ON>
    </ENTITY>
    <ENTITY>
      <DATAID>15</DATAID>
      <FIRST_NAME>AL-SHABAAB</FIRST_NAME>
      <UN_LIST_TYPE>Somalia</UN_LIST_TYPE>
      <REFERENCE_NUMBER>SOe.001</REFERENCE_NUMBER>
      <LISTED_ON>2010-01-01</LISTED_ON>
    </ENTITY>
    <ENTITY>
      <DATAID>16</DATAID>
      <FIRST_NAME>TOUS POUR LA PAIX ET LE DEVELOPPEMENT (NGO)</FIRST_NAME>
      <UN_LIST_TYPE>DRC</UN_LIST_TYPE>
      <REFERENCE_NUMBER>CDe.008</REFERENCE_NUMBER>
      <LISTED_ON>2005-01-01</LISTED_ON>
      <ENTITY_ALIAS>
        <QUALITY>Good</QUALITY>
        <ALIAS_NAME>TPD</ALIAS_NAME>
      </ENTITY_ALIAS>
    </ENTITY>
    <ENTITY>
      <DATAID>17</DATAID>
      <FIRST_NAME>SECOND ACADEMY OF NATURAL SCIENCES (KPE.018)</FIRST_NAME>
      <UN_LIST_TYPE>DPRK</UN_LIST_TYPE>
      <REFERENCE_NUMBER>KPe.021</REFERENCE_NUMBER>
      <LISTED_ON>2016-01-01</LISTED_ON>
    </ENTITY>
    <ENTITY>
      <DATAID>18</DATAID>
      <FIRST_NAME>Riyadus-Salikhin Reconnaissance and Sabotage battalion of Shahids (martyrs)</FIRST_NAME>
      <UN_LIST_TYPE>Al-Qaida</UN_LIST_TYPE>
      <REFERENCE_NUMBER>QDe.100</REFERENCE_NUMBER>
      <LISTED_ON>2003-01-01</LISTED_ON>
    </ENTITY>
  </ENTITIES>
</CONSOLIDATED_LIST>`;

const list = parseConsolidatedXml(xml);

test("Round 9 metadata/country parentheticals stay unpromoted at default minScore", () => {
  assert.equal(classifyParentheticalSegment("BRANCH LOCATED IN ALBU KAMAL, SYRIAN ARAB REPUBLIC"), "location_or_branch");
  assert.equal(classifyParentheticalSegment("UNION OF THE COMOROS"), "country_or_place");
  assert.equal(classifyParentheticalSegment("PAKISTAN"), "country_or_place");
  assert.deepEqual(
    expandParentheticalNameForms(
      "HANIFA MONEY EXCHANGE OFFICE (BRANCH LOCATED IN ALBU KAMAL, SYRIAN ARAB REPUBLIC)"
    ),
    ["HANIFA MONEY EXCHANGE OFFICE"]
  );
  assert.equal(
    searchConsolidatedList(list, {
      name: "BRANCH LOCATED IN ALBU KAMAL, SYRIAN ARAB REPUBLIC",
    }).total,
    0
  );
  assert.equal(searchConsolidatedList(list, { name: "UNION OF THE COMOROS" }).total, 0);
  assert.equal(searchConsolidatedList(list, { name: "Pakistan" }).total, 0);
  assert.equal(searchConsolidatedList(list, { name: "Syrian Arab Republic" }).total, 0);
  assert.equal(searchConsolidatedList(list, { name: "Comoros" }).total, 0);
});

test("doubtful markers are not promoted; real aliases still expand", () => {
  for (const [inner, kind] of [
    ["martyrs", "list_marker"],
    ["NGO", "list_marker"],
    ["KPE.018", "list_marker"],
    ["third", "list_marker"],
  ]) {
    assert.equal(classifyParentheticalSegment(inner), kind, inner);
    assert.equal(searchConsolidatedList(list, { name: inner }).total, 0, inner);
  }
  assert.ok(
    expandParentheticalNameForms(
      "أبو بكر البغدادي الحسيني القريشي (Abu Bakr al-Baghdadi al-Husayni al-Quraishi; Abu Bakr al-Baghdadi)"
    ).includes("Abu Bakr al-Baghdadi")
  );
  assert.ok(
    searchConsolidatedList(list, { name: "Abu Bakr al-Baghdadi" }).matches.some(
      (m) => m.referenceNumber === "QDi.299" && m.score >= 80
    )
  );
  assert.ok(
    searchConsolidatedList(list, { name: "ISIL-K" }).matches.some(
      (m) => m.referenceNumber === "QDe.161" && m.score >= 80
    )
  );
});

test("observed hyphen/acronym token-split behavior (document, do not invent policy)", () => {
  // Hyphen/slash splits into two tokens → exact listed form can clear 80.
  assert.deepEqual(normalizeName("ISIL-K").split(" ").filter(Boolean), ["isil", "k"]);
  assert.equal(nameSimilarity("ISIL-K", "ISIL-K"), 100);
  assert.equal(nameSimilarity("ISIL K", "ISIL-K"), 100);
  assert.equal(nameSimilarity("ISILK", "ISILK"), 79);
  assert.equal(searchConsolidatedList(list, { name: "ISIL-K" }).total, 1);
  assert.equal(searchConsolidatedList(list, { name: "ISILK" }).total, 0);

  // Single-token listed acronyms stay under the product-rule floor.
  assert.equal(nameSimilarity("ADF", "ADF"), 79);
  assert.equal(searchConsolidatedList(list, { name: "ADF" }).total, 0);

  // Article + one content word after normalize stays capped.
  assert.deepEqual(normalizeName("Al-Shabaab").split(" ").filter(Boolean), ["al", "shabaab"]);
  assert.equal(nameSimilarity("Al-Shabaab", "AL-SHABAAB"), 79);
  assert.equal(nameSimilarity("AL SHABAAB", "AL-SHABAAB"), 79);
  assert.equal(searchConsolidatedList(list, { name: "Al-Shabaab" }).total, 0);
});

test("classification snapshot behavior locks are not only self-echoes", () => {
  // If someone regenerated the fixture from a buggy classifier that promoted
  // BRANCH/COMOROS as aliases, these expand/search locks would still fail.
  assert.ok(!expandParentheticalNameForms("AL-HARAMAIN FOUNDATION (PAKISTAN)").includes("PAKISTAN"));
  assert.ok(
    !expandParentheticalNameForms("TOUS POUR LA PAIX ET LE DEVELOPPEMENT (NGO)").includes("NGO")
  );
  assert.ok(
    !expandParentheticalNameForms("SECOND ACADEMY OF NATURAL SCIENCES (KPE.018)").includes("KPE.018")
  );
  assert.ok(
    expandParentheticalNameForms("ISLAMIC STATE IN IRAQ AND THE LEVANT - KHORASAN (ISIL-K)").includes(
      "ISIL-K"
    )
  );
});
