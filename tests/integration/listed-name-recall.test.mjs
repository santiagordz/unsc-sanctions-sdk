import { test } from "node:test";
import assert from "node:assert/strict";
import { parseConsolidatedXml, searchConsolidatedList, normalizeName } from "../../dist/index.js";
import { fixture } from "../helpers.mjs";

const list = parseConsolidatedXml(fixture("consolidated_sample.xml"));

const PARTICLES = new Set([
  "bin",
  "bint",
  "ibn",
  "al",
  "el",
  "ul",
  "ud",
  "abd",
  "abu",
  "umm",
  "ben",
  "von",
  "van",
  "de",
  "da",
  "di",
  "del",
  "la",
  "le",
]);

const CORPORATE_SUFFIXES = new Set([
  "co",
  "ltd",
  "llc",
  "inc",
  "corp",
  "corporation",
  "company",
  "limited",
  "plc",
  "gmbh",
  "sa",
  "sas",
  "nv",
  "bv",
  "ag",
  "pty",
  "pvt",
  "lp",
  "llp",
]);

function contentTokenCount(name) {
  const tokens = normalizeName(name).split(" ").filter(Boolean);
  const content = tokens.filter((t) => !PARTICLES.has(t) && !CORPORATE_SUFFIXES.has(t));
  return (content.length > 0 ? content : tokens).length;
}

test("every multi-token fixture primary/variant still matches at minScore 80", () => {
  const queries = [];
  const singleToken = [];
  for (const rec of [...list.individuals, ...list.entities]) {
    const primary = rec.type === "Individual" ? rec.fullName : rec.name;
    for (const item of [
      { q: primary, kind: "primary" },
      { q: primary.toLowerCase(), kind: "case" },
      ...(rec.aliases[0] ? [{ q: rec.aliases[0].name, kind: "alias" }] : []),
    ]) {
      if (contentTokenCount(item.q) <= 1) singleToken.push({ ...item, ref: rec.referenceNumber });
      else queries.push({ ...item, ref: rec.referenceNumber });
    }
    const parts = primary.split(" ").filter(Boolean);
    if (parts.length >= 2) {
      queries.push({ q: [...parts].reverse().join(" "), ref: rec.referenceNumber, kind: "reorder" });
      if (parts.length >= 3) {
        queries.push({
          q: `${parts[0]} ${parts[parts.length - 1]}`,
          ref: rec.referenceNumber,
          kind: "partial",
        });
      }
    }
  }
  queries.push({
    q: "Forces Démocratiques Alliées-Armée Nationale de Libération de l'Ouganda",
    ref: "CDe.001",
    kind: "accent",
  });
  assert.ok(queries.length >= 30, `expected many recall queries, got ${queries.length}`);

  let min = 100;
  for (const { q, ref, kind } of queries) {
    const res = searchConsolidatedList(list, { name: q, limit: 8 });
    const hit = res.matches.find((m) => m.referenceNumber === ref);
    assert.ok(hit && hit.score >= 80, `${kind} ${JSON.stringify(q)} -> ${ref} score=${hit?.score}`);
    min = Math.min(min, hit.score);
  }

  // Product rule: one-word queries (incl. exact ADF / AL-QAida) cap at 79 and are reported apart.
  for (const { q, ref, kind } of singleToken) {
    const res = searchConsolidatedList(list, { name: q, minScore: 0, limit: 8 });
    const hit = res.matches.find((m) => m.referenceNumber === ref);
    assert.ok(hit, `${kind} single-token ${JSON.stringify(q)} missing ${ref}`);
    assert.ok(hit.score < 80, `${kind} single-token ${JSON.stringify(q)} score=${hit.score}`);
    assert.equal(hit.score, 79);
  }
  assert.ok(min >= 80, `fixture multi-token min ${min}`);
});

test("documented multi-token screening examples still return the expected top hit above minScore", () => {
  const cases = [
    ["Dawood Ibrahim", "QDi.135"],
    ["dawod ibrahim", "QDi.135"],
    ["Lashkar e Taiba", "QDe.118"],
    ["Bosco Ntaganda", "CDi.030"],
  ];
  for (const [name, ref] of cases) {
    const res = searchConsolidatedList(list, { name, limit: 3 });
    assert.equal(res.matches[0]?.referenceNumber, ref, name);
    assert.ok(res.matches[0].score >= 80, `${name} score=${res.matches[0]?.score}`);
  }
});

test("documented one-word screening examples cap below 80 but remain findable with a lower minScore", () => {
  for (const [name, ref] of [
    ["LET", "QDe.118"],
    ["ADF", "CDe.001"],
    ["القاعدة", "QDe.004"],
  ]) {
    assert.equal(searchConsolidatedList(list, { name }).total, 0, name);
    const res = searchConsolidatedList(list, { name, minScore: 70, limit: 3 });
    assert.equal(res.matches[0]?.referenceNumber, ref, name);
    assert.equal(res.matches[0]?.score, 79, `${name} score=${res.matches[0]?.score}`);
  }
});
