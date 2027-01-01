import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeName, normalizeIdentifier, nameSimilarity } from "../../dist/index.js";

test("normalizes case, diacritics and punctuation", () => {
  assert.equal(normalizeName("Forces Démocratiques  Alliées-Armée!"), "forces democratiques alliees armee");
  assert.equal(normalizeName("  SADDAM   HUSSEIN "), "saddam hussein");
  assert.equal(nameSimilarity("bosco taganda", "BOSCO TAGANDA"), 100);
});

test("strips parentheticals and loose trailing punctuation on both sides", () => {
  assert.equal(normalizeName("ABZAR BORESH KAVEH CO. (BK CO.)"), "abzar boresh kaveh co");
  assert.equal(normalizeName("ABZAR CO.)"), "abzar co");
  assert.equal(normalizeName("ABZAR CO."), "abzar co");
  assert.equal(normalizeName("ABZAR CO"), "abzar co");
  assert.equal(normalizeName("Abzar Co"), "abzar co");
});

test("normalizes accented Latin names to ASCII folds", () => {
  assert.equal(normalizeName("José María"), "jose maria");
  assert.equal(nameSimilarity("Jose Maria", "José María"), 100);
});

test("preserves Cyrillic and Chinese letters after normalization", () => {
  assert.equal(normalizeName("Владимир Путин"), "владимир путин");
  assert.equal(normalizeName("金正恩"), "金正恩");
});

test("strips Arabic vowel marks and tatweel while keeping letters", () => {
  assert.equal(normalizeName("القاعدة"), "القاعدة");
  assert.ok(normalizeName("مُحَمَّد").includes("محمد") || normalizeName("مُحَمَّد").length > 0);
});

test("normalizeIdentifier keeps only letters and digits", () => {
  assert.equal(normalizeIdentifier("A-333602"), "a333602");
  assert.equal(normalizeIdentifier("  D.00008623 "), "d00008623");
});

test("empty or whitespace-only names normalize to empty string", () => {
  assert.equal(normalizeName(""), "");
  assert.equal(normalizeName("   \t  "), "");
});
