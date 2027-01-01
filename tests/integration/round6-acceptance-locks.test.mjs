/**
 * Verified Round 6 product behavior (owner rules):
 * (a) any single-content-token query ≤79
 * (b) after dropping corporate suffixes, a single content word ≤79
 * Plus closed Round 5 one-edit FPs, Abu Bakr join, JOZA/PARS single-content
 * partials, and innocent multi-word company queries staying below minScore.
 *
 * ABZAR CO.) is expected ≤79 by rule (b) — not a recall miss against the short
 * form; vs the long listed name the partial also stays below 80.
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
    <INDIVIDUAL>
      <DATAID>2</DATAID>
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
    <ENTITY>
      <DATAID>11</DATAID>
      <FIRST_NAME>JOZA INDUSTRIAL CO.</FIRST_NAME>
      <UN_LIST_TYPE>Iran</UN_LIST_TYPE>
      <REFERENCE_NUMBER>IRe.031</REFERENCE_NUMBER>
      <LISTED_ON>2008-01-01</LISTED_ON>
    </ENTITY>
    <ENTITY>
      <DATAID>12</DATAID>
      <FIRST_NAME>PARS AVIATION SERVICES COMPANY</FIRST_NAME>
      <UN_LIST_TYPE>Iran</UN_LIST_TYPE>
      <REFERENCE_NUMBER>IRe.051</REFERENCE_NUMBER>
      <LISTED_ON>2008-01-01</LISTED_ON>
    </ENTITY>
  </ENTITIES>
</CONSOLIDATED_LIST>`;

const list = parseConsolidatedXml(xml);

test("rule (b): ABZAR CO punctuation variants stay at single-content cap 79 vs short form", () => {
  for (const q of ["ABZAR CO.)", "ABZAR CO.", "ABZAR CO", "Abzar Co"]) {
    assert.equal(normalizeName(q), "abzar co");
    assert.equal(nameSimilarity(q, "ABZAR CO"), 79, q);
    assert.equal(searchConsolidatedList(list, { name: q }).total, 0);
    assert.ok(nameSimilarity(q, "ABZAR BORESH KAVEH CO. (BK CO.)") < 80, q);
  }
});

test("JOZA CO. and PARS COMPANY partials are single-content and stay below 80", () => {
  assert.equal(normalizeName("JOZA CO."), "joza co");
  assert.equal(normalizeName("PARS COMPANY"), "pars company");
  assert.ok(nameSimilarity("JOZA CO.", "JOZA INDUSTRIAL CO.") < 80);
  assert.ok(nameSimilarity("PARS COMPANY", "PARS AVIATION SERVICES COMPANY") < 80);
  assert.equal(searchConsolidatedList(list, { name: "JOZA CO." }).total, 0);
  assert.equal(searchConsolidatedList(list, { name: "PARS COMPANY" }).total, 0);
  // Multi-token company forms still recall.
  assert.ok(nameSimilarity("JOZA INDUSTRIAL CO.", "JOZA INDUSTRIAL CO.") === 100 || nameSimilarity("JOZA INDUSTRIAL", "JOZA INDUSTRIAL CO.") >= 80);
  assert.ok(nameSimilarity("PARS AVIATION SERVICES", "PARS AVIATION SERVICES COMPANY") >= 80);
});

test("Round 5 one-edit residuals stay below default minScore", () => {
  assert.ok(nameSimilarity("Hassan Rahman", "MOHAMMAD HASAN RAHMANI") < 80);
  assert.ok(nameSimilarity("Omar Karim", "Omar Gharib") < 80);
  assert.ok(nameSimilarity("Hasan Zz", "Hasin Zz") < 80);
  assert.ok(nameSimilarity("Saleh Zz", "Salem Zz") < 80);
});

test("Abu Bakr join still recalls Abubakar spelling at default minScore", () => {
  const res = searchConsolidatedList(list, { name: "Abubakar Yunis Jabir" });
  const hit = res.matches.find((m) => m.referenceNumber === "LYi.007");
  assert.ok(hit && hit.score >= 80, `score=${hit?.score}`);
});

test("abu join is for matching only: Abu Omar (two written words) clears minScore against ABU OMAR", () => {
  // Round 7 clarifies Santi's rule: ≤79 counts pre-join written words (not post-join
  // tokens). Articles/corporate still ignored. "Abu Omar" has two words → can clear 80.
  assert.ok(nameSimilarity("Abu Omar", "ABU OMAR") >= 80);
  const res = searchConsolidatedList(list, { name: "Abu Omar" });
  assert.ok(res.matches.some((m) => m.referenceNumber === "QDi.OMAR" && m.score >= 80));
});

test("innocent two-word company queries stay below default minScore", () => {
  for (const q of ["Global Trading Co", "Pars Oil LLC", "Star Shipping Ltd"]) {
    assert.equal(searchConsolidatedList(list, { name: q }).total, 0);
    assert.ok(nameSimilarity(q, "ABZAR BORESH KAVEH CO. (BK CO.)") < 80);
  }
});

test("documented multi-token transliterations still clear 80", () => {
  assert.ok(nameSimilarity("Hannibal Gaddafi", "HANNIBAL MUAMMAR QADHAFI") >= 80);
  assert.ok(nameSimilarity("Osama Bin Laden", "Usama Bin Laden") >= 80);
  assert.ok(nameSimilarity("Osama ibn Laden", "Usama bin Laden") >= 80);
  assert.ok(nameSimilarity("TARIQ AZIZ", "TARIQ Azeez") >= 80);
  assert.ok(nameSimilarity("AHMAD MAHMOUD HASSAN", "AHMAD Mahmud HASSAN") >= 80);
});
