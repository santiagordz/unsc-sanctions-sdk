import { test } from "node:test";
import assert from "node:assert/strict";
import { nameSimilarity } from "../../dist/index.js";

test("exact multi-token normalized names score 100", () => {
  assert.equal(nameSimilarity("Dawood Ibrahim Kaskar", "DAWOOD IBRAHIM KASKAR"), 100);
});

test("empty query or candidate scores 0", () => {
  assert.equal(nameSimilarity("", "Dawood"), 0);
  assert.equal(nameSimilarity("Dawood", ""), 0);
  assert.equal(nameSimilarity("   ", "Dawood"), 0);
});

test("partial multi-token queries score at least 95 when tokens are contained", () => {
  assert.ok(nameSimilarity("Dawood Ibrahim", "DAWOOD IBRAHIM KASKAR") >= 95);
});

test("single-token queries stay below 80 even when exact", () => {
  assert.ok(nameSimilarity("Dawood", "DAWOOD IBRAHIM KASKAR") < 80);
  assert.ok(nameSimilarity("Osama", "Usama Bin Laden") < 80);
  assert.equal(nameSimilarity("Dawood", "DAWOOD"), 79);
  assert.equal(nameSimilarity("Hassan", "Hassan"), 79);
  assert.equal(nameSimilarity("John", "John"), 79);
  assert.equal(nameSimilarity("LET", "LET"), 79);
});

test("phonetic transliteration pairs still score strongly in multi-token names", () => {
  assert.ok(nameSimilarity("Osama Bin Laden", "Usama Bin Laden") >= 95);
  assert.ok(nameSimilarity("Mohammed Hamza Zubaidi", "MUHAMMAD HAMZA ZUBAIDI") >= 95);
});

test("prefix-like near strings do not score as strong token matches", () => {
  assert.equal(nameSimilarity("Ming", "MINING"), 0);
  assert.equal(nameSimilarity("John", "JOHNSON"), 0);
  assert.equal(nameSimilarity("Martinez", "MARINE"), 0);
});

test("loose phonetic pairs do not unlock containment boost alone", () => {
  assert.ok(nameSimilarity("Hassan Ali", "OMAR ALI HUSSAIN") < 80);
});

test("single-character differences stay below exact 100", () => {
  const score = nameSimilarity("dawod ibrahim", "dawood ibrahim");
  assert.ok(score < 100);
  assert.ok(score >= 90);
});

test("unrelated names score low", () => {
  assert.ok(nameSimilarity("zzqxqv totally unrelated", "DAWOOD IBRAHIM KASKAR") < 50);
});
