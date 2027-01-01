import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseConsolidatedXml,
  searchConsolidatedList,
  UNSCValidationError,
} from "../../dist/index.js";
import { fixture } from "../helpers.mjs";

const list = parseConsolidatedXml(fixture("consolidated_sample.xml"));

test("known listed names match above the default minScore", () => {
  const cases = [
    ["Dawood Ibrahim", "QDi.135"],
    ["BOSCO NTAGANDA", "CDi.030"],
    ["LASHKAR-E-TAYYIBA", "QDe.118"],
    ["محمد لكحل", "QDi.062"],
    ["Allied Democratic Forces", "CDe.001"],
    ["Eric Badege", "CDi.001"],
  ];
  for (const [name, ref] of cases) {
    const res = searchConsolidatedList(list, { name, limit: 1 });
    assert.equal(res.matches[0]?.referenceNumber, ref, name);
    assert.ok(res.matches[0].score >= 80, `${name} score=${res.matches[0]?.score}`);
  }
});

test("one-word listed original-script names cap below default minScore", () => {
  assert.equal(searchConsolidatedList(list, { name: "القاعدة" }).total, 0);
  const res = searchConsolidatedList(list, { name: "القاعدة", minScore: 70, limit: 1 });
  assert.equal(res.matches[0]?.referenceNumber, "QDe.004");
  assert.equal(res.matches[0]?.score, 79);
});

test("innocent full Western names do not match at default minScore", () => {
  for (const name of ["John Smith", "Maria Garcia", "Emily Johnson"]) {
    const res = searchConsolidatedList(list, { name });
    assert.equal(res.total, 0, name);
  }
});

test("Cyrillic and Chinese queries that are not on the fixture list return no matches", () => {
  assert.equal(searchConsolidatedList(list, { name: "Владимир Путин" }).total, 0);
  assert.equal(searchConsolidatedList(list, { name: "金正恩" }).total, 0);
});

test("rejects non-finite and out-of-range numeric options", () => {
  for (const minScore of [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NaN, -1, 101, "80", true, {}, []]) {
    assert.throws(() => searchConsolidatedList(list, { name: "x", minScore }), UNSCValidationError);
  }
  for (const limit of [Number.POSITIVE_INFINITY, Number.NaN, -1, 0, 1.5, "1", true]) {
    assert.throws(() => searchConsolidatedList(list, { limit }), UNSCValidationError);
  }
});

test("rejects boolean and object values for string search fields", () => {
  for (const bad of [true, false, 12, {}, []]) {
    assert.throws(() => searchConsolidatedList(list, { name: bad }), UNSCValidationError);
    assert.throws(() => searchConsolidatedList(list, { committee: bad }), UNSCValidationError);
    assert.throws(() => searchConsolidatedList(list, { country: bad }), UNSCValidationError);
  }
});

test("minScore 0 returns every filtered record when a name is provided", () => {
  const res = searchConsolidatedList(list, { name: "zzzz", minScore: 0 });
  assert.equal(res.total, 9);
  assert.ok(res.matches.every((m) => typeof m.score === "number"));
});

test("minScore 100 requires exact normalized equality", () => {
  assert.equal(searchConsolidatedList(list, { name: "Dawood Ibrahim", minScore: 100 }).total, 0);
  assert.equal(searchConsolidatedList(list, { name: "DAWOOD IBRAHIM KASKAR", minScore: 100 }).total, 1);
});

test("search is idempotent across repeated calls", () => {
  const params = { name: "Ibrahim", minScore: 50 };
  const a = searchConsolidatedList(list, params);
  const b = searchConsolidatedList(list, params);
  assert.deepEqual(a, b);
});
