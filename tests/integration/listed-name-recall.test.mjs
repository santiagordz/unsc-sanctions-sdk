import { test } from "node:test";
import assert from "node:assert/strict";
import { parseConsolidatedXml, searchConsolidatedList } from "../../dist/index.js";
import { fixture } from "../helpers.mjs";

const list = parseConsolidatedXml(fixture("consolidated_sample.xml"));

test("every fixture primary name, case variant, first alias and reordered tokens still match at minScore 80", () => {
  const queries = [];
  for (const rec of [...list.individuals, ...list.entities]) {
    const primary = rec.type === "Individual" ? rec.fullName : rec.name;
    queries.push({ q: primary, ref: rec.referenceNumber, kind: "primary" });
    queries.push({ q: primary.toLowerCase(), ref: rec.referenceNumber, kind: "case" });
    if (rec.aliases[0]) queries.push({ q: rec.aliases[0].name, ref: rec.referenceNumber, kind: "alias" });
    const parts = primary.split(" ").filter(Boolean);
    if (parts.length >= 2) {
      queries.push({ q: [...parts].reverse().join(" "), ref: rec.referenceNumber, kind: "reorder" });
      if (parts.length >= 3) {
        queries.push({ q: `${parts[0]} ${parts[parts.length - 1]}`, ref: rec.referenceNumber, kind: "partial" });
      }
    }
  }
  queries.push({
    q: "Forces Démocratiques Alliées-Armée Nationale de Libération de l'Ouganda",
    ref: "CDe.001",
    kind: "accent",
  });
  assert.ok(queries.length >= 30, `expected many recall queries, got ${queries.length}`);

  for (const { q, ref, kind } of queries) {
    const res = searchConsolidatedList(list, { name: q, limit: 8 });
    const hit = res.matches.find((m) => m.referenceNumber === ref);
    assert.ok(hit && hit.score >= 80, `${kind} ${JSON.stringify(q)} -> ${ref} score=${hit?.score}`);
  }
});

test("documented screening examples still return the expected top hit above minScore", () => {
  const cases = [
    ["Dawood Ibrahim", "QDi.135"],
    ["dawod ibrahim", "QDi.135"],
    ["القاعدة", "QDe.004"],
    ["Lashkar e Taiba", "QDe.118"],
    ["Bosco Ntaganda", "CDi.030"],
    ["LET", "QDe.118"],
    ["ADF", "CDe.001"],
  ];
  for (const [name, ref] of cases) {
    const res = searchConsolidatedList(list, { name, limit: 3 });
    assert.equal(res.matches[0]?.referenceNumber, ref, name);
    assert.ok(res.matches[0].score >= 80, `${name} score=${res.matches[0]?.score}`);
  }
});
