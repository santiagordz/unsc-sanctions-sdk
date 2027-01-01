import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseConsolidatedXml,
  searchConsolidatedList,
  nameSimilarity,
  UNSCSanctionsClient,
  UNSCError,
  UNSCValidationError,
  MAX_NAME_LENGTH,
} from "../../dist/index.js";
import { fixture } from "../helpers.mjs";

const xml = fixture("consolidated_sample.xml");
const list = parseConsolidatedXml(xml);

test("fixture still parses to 6 individuals and 3 entities after XML well-formedness checks", () => {
  assert.equal(list.individuals.length, 6);
  assert.equal(list.entities.length, 3);
  assert.equal(list.metadata.individualCount, 6);
  assert.equal(list.metadata.entityCount, 3);
});

test("short stopwords and three-letter tokens do not match the fixture at default minScore", () => {
  for (const name of ["the", "a", "al", "Lee", "Kim", "Ali"]) {
    assert.equal(searchConsolidatedList(list, { name }).total, 0, name);
  }
});

test("fixture primary names, first aliases, reversed tokens, casing and accent variants still match", () => {
  const queries = [];
  for (const rec of [...list.individuals, ...list.entities]) {
    const primary = rec.type === "Individual" ? rec.fullName : rec.name;
    queries.push({ q: primary, ref: rec.referenceNumber });
    queries.push({ q: primary.toLowerCase(), ref: rec.referenceNumber });
    if (rec.aliases[0]) queries.push({ q: rec.aliases[0].name, ref: rec.referenceNumber });
    const parts = primary.split(" ").filter(Boolean);
    if (parts.length >= 2) queries.push({ q: [...parts].reverse().join(" "), ref: rec.referenceNumber });
  }
  queries.push({
    q: "Forces Démocratiques Alliées-Armée Nationale de Libération de l'Ouganda",
    ref: "CDe.001",
  });
  assert.ok(queries.length >= 20);
  for (const { q, ref } of queries) {
    const res = searchConsolidatedList(list, { name: q, limit: 8 });
    const hit = res.matches.find((m) => m.referenceNumber === ref);
    assert.ok(hit && hit.score >= 80, `${q} -> ${ref} score=${hit?.score}`);
  }
});

test("empty, whitespace, null and non-string name values throw UNSCValidationError", () => {
  for (const name of ["", "   ", "\t", "\n", "\t\n  ", null, 5, true, {}, []]) {
    assert.throws(() => searchConsolidatedList(list, { name }), UNSCValidationError);
  }
});

test("omitting name still performs a filter-only search with score null", () => {
  const omitted = searchConsolidatedList(list, {});
  const undef = searchConsolidatedList(list, { name: undefined });
  assert.equal(omitted.total, 9);
  assert.equal(undef.total, 9);
  assert.ok(omitted.matches.every((m) => m.score === null));
});

test("name length 511 and 512 are accepted and 513 is rejected", () => {
  assert.equal(MAX_NAME_LENGTH, 512);
  assert.equal(nameSimilarity("A".repeat(511), "A".repeat(511)), 100);
  assert.equal(nameSimilarity("A".repeat(512), "A".repeat(512)), 100);
  assert.throws(() => nameSimilarity("A".repeat(513), "A".repeat(513)), UNSCValidationError);
  assert.throws(() => searchConsolidatedList(list, { name: "A".repeat(513) }), UNSCValidationError);
});

test("length cap counts UTF-16 code units for multibyte and emoji strings", () => {
  assert.equal(nameSimilarity("م".repeat(512), "Dawood"), 0);
  assert.throws(() => nameSimilarity("م".repeat(513), "Dawood"), UNSCValidationError);
  assert.equal("😀".repeat(256).length, 512);
  assert.equal(nameSimilarity("😀".repeat(256), "Dawood"), 0);
  assert.throws(() => nameSimilarity("😀".repeat(257), "Dawood"), UNSCValidationError);
});

test("truncated XML, HTML error pages and a wrong root element throw UNSCError", () => {
  assert.throws(() => parseConsolidatedXml(xml.slice(0, 800)), UNSCError);
  assert.throws(() => parseConsolidatedXml(xml.slice(0, xml.lastIndexOf("</CONSOLIDATED_LIST>"))), UNSCError);
  assert.throws(() => parseConsolidatedXml("<html><body>502 Bad Gateway"), UNSCError);
  assert.throws(() => parseConsolidatedXml("<html><body>error</body></html>"), UNSCError);
  assert.throws(
    () => parseConsolidatedXml("<?xml version='1.0'?><SANCTIONS_LIST></SANCTIONS_LIST>"),
    UNSCError
  );
  assert.throws(() => parseConsolidatedXml(""), UNSCError);
});

test("a failed first fetch or HTML body does not poison later successful client calls", async () => {
  let n = 0;
  const client = new UNSCSanctionsClient({
    fetch: async () => {
      n += 1;
      if (n === 1) throw new TypeError("simulated network fail");
      return new Response(xml, { status: 200, headers: { etag: '"e"' } });
    },
  });
  await assert.rejects(() => client.getList(), UNSCError);
  assert.equal((await client.getList()).individuals.length, 6);

  let m = 0;
  const client2 = new UNSCSanctionsClient({
    fetch: async () => {
      m += 1;
      if (m === 1) return new Response("<html>nope</html>", { status: 200 });
      return new Response(xml, { status: 200, headers: { etag: '"e"' } });
    },
  });
  await assert.rejects(() => client2.getList(), UNSCError);
  assert.equal((await client2.getList()).individuals.length, 6);
});

test("concurrent cold-cache client calls share one download after the parser hardening", async () => {
  let starts = 0;
  const client = new UNSCSanctionsClient({
    fetch: async () => {
      starts += 1;
      await new Promise((r) => setTimeout(r, 30));
      return new Response(xml, { status: 200, headers: { etag: '"e"' } });
    },
  });
  const [a, meta, search] = await Promise.all([
    client.getList(),
    client.getMetadata(),
    client.search({ name: "Dawood Ibrahim" }),
  ]);
  assert.equal(starts, 1);
  assert.equal(a.individuals.length, 6);
  assert.equal(meta.individualCount, 6);
  assert.equal(search.matches[0].referenceNumber, "QDi.135");
});
