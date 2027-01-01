import { test } from "node:test";
import assert from "node:assert/strict";
import { nameSimilarity } from "../../dist/index.js";

test("exact normalized names score 100", () => {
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

test("single-character differences stay below exact 100", () => {
  const score = nameSimilarity("dawod ibrahim", "dawood ibrahim");
  assert.ok(score >= 85 && score < 100, `score=${score}`);
});

test("unrelated names score low", () => {
  assert.ok(nameSimilarity("zzqxqv totally unrelated", "DAWOOD IBRAHIM KASKAR") < 50);
});
