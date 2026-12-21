import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseConsolidatedXml,
  searchConsolidatedList,
  nameSimilarity,
  normalizeName,
  UNSCValidationError,
  DEFAULT_MIN_SCORE,
} from "../dist/index.js";
import { fixture } from "./helpers.mjs";

const list = parseConsolidatedXml(fixture("consolidated_sample.xml"));
const refs = (res) => res.matches.map((m) => m.referenceNumber);

test("normalizes case, diacritics and punctuation", () => {
  assert.equal(normalizeName("Forces Démocratiques  Alliées-Armée!"), "forces democratiques alliees armee");
  assert.equal(normalizeName("  SADDAM   HUSSEIN "), "saddam hussein");
  assert.equal(nameSimilarity("bosco taganda", "BOSCO TAGANDA"), 100);
});

test("exact name match scores 100 and is ranked first", () => {
  const res = searchConsolidatedList(list, { name: "Dawood Ibrahim Kaskar" });
  assert.equal(res.matches[0].referenceNumber, "QDi.135");
  assert.equal(res.matches[0].score, 100);
  assert.equal(res.matches[0].matchedOn, "name");
  assert.equal(res.matches[0].matchedName, "DAWOOD IBRAHIM KASKAR");
  assert.equal(res.matches[0].record.dataId, "112138");
  assert.equal(res.count, res.matches.length);
});

test("partial names score high", () => {
  const res = searchConsolidatedList(list, { name: "Dawood Ibrahim" });
  assert.equal(res.matches[0].referenceNumber, "QDi.135");
  assert.ok(res.matches[0].score >= 95);
});

test("matches ignoring diacritics", () => {
  const res = searchConsolidatedList(list, { name: "Forces Democratiques Alliees-Armee Nationale de Liberation de l'Ouganda" });
  assert.equal(res.matches[0].referenceNumber, "CDe.001");
  assert.equal(res.matches[0].score, 100);
  assert.equal(res.matches[0].matchedOn, "alias");
});

test("matches aliases and reports matchedOn: alias", () => {
  const res = searchConsolidatedList(list, { name: "Bosco Ntaganda" });
  assert.equal(res.matches[0].referenceNumber, "CDi.030");
  assert.equal(res.matches[0].score, 100);
  assert.equal(res.matches[0].matchedOn, "alias");

  const adf = searchConsolidatedList(list, { name: "Allied Democratic Forces" });
  assert.equal(adf.matches[0].referenceNumber, "CDe.001");
  assert.equal(adf.matches[0].type, "Entity");
});

test("matches names in the original script", () => {
  const res = searchConsolidatedList(list, { name: "القاعدة" });
  assert.equal(res.matches[0].referenceNumber, "QDe.004");
  assert.equal(res.matches[0].score, 100);
  assert.equal(res.matches[0].matchedOn, "originalScript");

  const ind = searchConsolidatedList(list, { name: "محمد لكحل" });
  assert.equal(ind.matches[0].referenceNumber, "QDi.062");
  assert.equal(ind.matches[0].matchedOn, "originalScript");
});

test("tolerates typos with fuzzy matching", () => {
  const res = searchConsolidatedList(list, { name: "dawod ibrahim" });
  assert.equal(res.matches[0].referenceNumber, "QDi.135");
  assert.ok(res.matches[0].score >= 85 && res.matches[0].score < 100, "score " + res.matches[0].score);

  const typo2 = searchConsolidatedList(list, { name: "Lashkar e Taiba" });
  assert.equal(typo2.matches[0].referenceNumber, "QDe.118");
  assert.ok(typo2.matches[0].score >= 90);
});

test("applies the default minScore of 80 and respects a custom minScore", () => {
  assert.equal(DEFAULT_MIN_SCORE, 80);
  const none = searchConsolidatedList(list, { name: "zzqxqv totally unrelated" });
  assert.equal(none.count, 0);
  assert.deepEqual(none.matches, []);

  const loose = searchConsolidatedList(list, { name: "Ibrahim", minScore: 60 });
  const strict = searchConsolidatedList(list, { name: "Ibrahim", minScore: 100 });
  assert.ok(loose.total >= strict.total);
  assert.ok(loose.matches.every((m) => m.score >= 60));
  assert.ok(strict.matches.every((m) => m.score === 100));

  const def = searchConsolidatedList(list, { name: "Ibrahim" });
  assert.ok(def.matches.every((m) => m.score >= 80));
});

test("results are sorted by descending score", () => {
  const res = searchConsolidatedList(list, { name: "Mohamed", minScore: 0 });
  for (let i = 1; i < res.matches.length; i++) assert.ok(res.matches[i - 1].score >= res.matches[i].score);
});

test("filter-only searches without a name return score: null", () => {
  const res = searchConsolidatedList(list, { type: "Entity" });
  assert.equal(res.total, 3);
  assert.ok(res.matches.every((m) => m.score === null && m.matchedName === null && m.matchedOn === null));
  assert.ok(res.matches.every((m) => m.type === "Entity"));

  const all = searchConsolidatedList(list);
  assert.equal(all.total, 9);
  assert.ok(all.matches.every((m) => m.score === null));
});

test("filters by type (case-insensitive)", () => {
  const res = searchConsolidatedList(list, { name: "Al-Qaida", type: "individual", minScore: 50 });
  assert.ok(res.matches.every((m) => m.type === "Individual"));
  const ents = searchConsolidatedList(list, { name: "Al-Qaida", type: "ENTITY" });
  assert.equal(ents.matches[0].referenceNumber, "QDe.004");
  assert.ok(ents.matches.every((m) => m.type === "Entity"));
});

test("filters by committee / unListType", () => {
  assert.deepEqual(refs(searchConsolidatedList(list, { committee: "drc" })).sort(), ["CDe.001", "CDi.001", "CDi.030"]);
  assert.deepEqual(refs(searchConsolidatedList(list, { unListType: "SouthSudan" })), ["SSi.001"]);
  assert.deepEqual(refs(searchConsolidatedList(list, { committee: "DRC", type: "Entity" })), ["CDe.001"]);
});

test("filters by referenceNumber", () => {
  const res = searchConsolidatedList(list, { referenceNumber: "ssi.001" });
  assert.deepEqual(refs(res), ["SSi.001"]);
  assert.equal(res.matches[0].score, null);
});

test("filters by nationality (individuals only)", () => {
  assert.deepEqual(refs(searchConsolidatedList(list, { nationality: "morocco" })), ["QDi.080"]);
  assert.deepEqual(refs(searchConsolidatedList(list, { nationality: "congo" })).sort(), ["CDi.001", "CDi.030"]);
});

test("filters by country across addresses, nationalities and places of birth", () => {
  const pk = refs(searchConsolidatedList(list, { country: "Pakistan" }));
  assert.ok(pk.includes("QDi.135"));
  const rw = refs(searchConsolidatedList(list, { country: "rwanda" }));
  assert.ok(rw.includes("CDi.001"), "address country");
  assert.ok(rw.includes("CDi.030"), "place of birth country");
  const belgium = refs(searchConsolidatedList(list, { country: "Belgium" }));
  assert.deepEqual(belgium, ["CDi.030"]);
});

test("filters by document number ignoring punctuation and case", () => {
  assert.deepEqual(refs(searchConsolidatedList(list, { documentNumber: "a333602" })), ["QDi.135"]);
  assert.deepEqual(refs(searchConsolidatedList(list, { documentNumber: "A-333602" })), ["QDi.135"]);
  assert.deepEqual(refs(searchConsolidatedList(list, { documentNumber: "d00008623" })), ["SSi.001"]);
  assert.deepEqual(refs(searchConsolidatedList(list, { documentNumber: "nope-000" })), []);
});

test("filters by listedAfter / listedBefore (inclusive) and handles offset listing dates", () => {
  const after = refs(searchConsolidatedList(list, { listedAfter: "2012-12-31" })).sort();
  assert.deepEqual(after, ["CDe.001", "CDi.001", "SSi.001"]);
  const before = refs(searchConsolidatedList(list, { listedBefore: "2002-09-30" })).sort();
  assert.deepEqual(before, ["QDe.004", "QDi.062", "QDi.080"]);
  const range = refs(searchConsolidatedList(list, { listedAfter: "2015-07-01", listedBefore: "2015-07-01" }));
  assert.deepEqual(range, ["SSi.001"]);
});

test("combines name search with filters", () => {
  const res = searchConsolidatedList(list, { name: "Bosco", committee: "DRC", type: "Individual" });
  assert.deepEqual(refs(res), ["CDi.030"]);
  const none = searchConsolidatedList(list, { name: "Bosco", committee: "Al-Qaida" });
  assert.equal(none.count, 0);
});

test("applies limit and reports total before limit", () => {
  const res = searchConsolidatedList(list, { limit: 2 });
  assert.equal(res.count, 2);
  assert.equal(res.matches.length, 2);
  assert.equal(res.total, 9);
  const named = searchConsolidatedList(list, { name: "Mohamed", minScore: 0, limit: 1 });
  assert.equal(named.count, 1);
  assert.equal(named.total, 9);
});

test("is deterministic", () => {
  const a = searchConsolidatedList(list, { name: "Ibrahim", minScore: 50 });
  const b = searchConsolidatedList(list, { name: "Ibrahim", minScore: 50 });
  assert.deepEqual(a, b);
});

for (const [label, params] of [
  ["type", { type: "Vessel" }],
  ["minScore above 100", { name: "x", minScore: 101 }],
  ["minScore below 0", { name: "x", minScore: -1 }],
  ["minScore NaN", { name: "x", minScore: Number.NaN }],
  ["limit 0", { limit: 0 }],
  ["limit fractional", { limit: 1.5 }],
  ["listedAfter format", { listedAfter: "31/12/2012" }],
  ["listedBefore format", { listedBefore: "yesterday" }],
  ["non-string name", { name: 5 }],
  ["conflicting committee/unListType", { committee: "DRC", unListType: "Iraq" }],
  ["documentNumber without alphanumerics", { documentNumber: "--" }],
]) {
  test("rejects invalid " + label + " with UNSCValidationError", () => {
    assert.throws(() => searchConsolidatedList(list, params), (e) => e instanceof UNSCValidationError && e.name === "UNSCValidationError" && e instanceof Error);
  });
}
