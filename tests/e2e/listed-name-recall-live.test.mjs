/**
 * Live recall lock: sample listed records and confirm multi-token primary names
 * plus common multi-token variants still clear minScore 80.
 * One-word queries (after normalize + dropping particles) follow the product rule
 * and are capped below 80 — reported separately, including exact listed singles.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { UNSCSanctionsClient, searchConsolidatedList, normalizeName } from "../../dist/index.js";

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

/** Mirrors src/search.ts corporate suffixes — non-content for the product rule. */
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

function variantsFor(rec) {
  const primary = rec.type === "Individual" ? rec.fullName : rec.name;
  const out = [{ q: primary, kind: "primary" }];
  out.push({ q: primary.toLowerCase(), kind: "case" });
  out.push({ q: primary.toUpperCase(), kind: "upper" });
  for (const alias of rec.aliases.slice(0, 3)) out.push({ q: alias.name, kind: "alias" });
  if (rec.nameOriginalScript) out.push({ q: rec.nameOriginalScript, kind: "script" });
  const parts = primary.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) out.push({ q: [...parts].reverse().join(" "), kind: "reorder" });
  if (parts.length >= 3) out.push({ q: `${parts[0]} ${parts[parts.length - 1]}`, kind: "partial" });
  return out;
}

test("live sample keeps multi-token primary/variant recall at minScore 80; one-word capped", async () => {
  const client = new UNSCSanctionsClient();
  const list = await client.getList();
  const records = [...list.individuals, ...list.entities];
  const sample = [];
  for (let i = 0; i < 50; i++) sample.push(records[Math.floor((i * records.length) / 50)]);

  let primaryOk = 0;
  let primaryTotal = 0;
  let variantOk = 0;
  let variantTotal = 0;
  let minPrimary = 100;
  let minVariant = 100;
  const fails = [];
  const singleTokenQueries = [];

  for (const rec of sample) {
    const primary = rec.type === "Individual" ? rec.fullName : rec.name;
    const primaryRes = searchConsolidatedList(list, { name: primary, minScore: 0, limit: 5 });
    const primaryHit = primaryRes.matches.find((m) => m.referenceNumber === rec.referenceNumber);

    if (contentTokenCount(primary) <= 1) {
      singleTokenQueries.push({
        kind: "primary",
        q: primary,
        ref: rec.referenceNumber,
        score: primaryHit?.score ?? 0,
      });
      assert.ok(primaryHit, `missing single-token primary ${primary}`);
      assert.ok(primaryHit.score < 80, `single-token primary ${primary} score=${primaryHit.score}`);
    } else {
      primaryTotal++;
      if (primaryHit && primaryHit.score >= 80) {
        primaryOk++;
        minPrimary = Math.min(minPrimary, primaryHit.score);
      } else {
        fails.push({ kind: "primary", q: primary, ref: rec.referenceNumber, score: primaryHit?.score });
      }
    }

    for (const { q, kind } of variantsFor(rec)) {
      if (kind === "primary") continue;
      const res = searchConsolidatedList(list, { name: q, minScore: 0, limit: 8 });
      const hit = res.matches.find((m) => m.referenceNumber === rec.referenceNumber);

      if (contentTokenCount(q) <= 1) {
        singleTokenQueries.push({
          kind,
          q,
          ref: rec.referenceNumber,
          score: hit?.score ?? 0,
        });
        continue;
      }

      variantTotal++;
      if (hit && hit.score >= 80) {
        variantOk++;
        minVariant = Math.min(minVariant, hit.score);
      } else {
        fails.push({ kind, q, ref: rec.referenceNumber, score: hit?.score });
      }
    }
  }

  assert.equal(fails.length, 0, `recall failures: ${JSON.stringify(fails.slice(0, 10))}`);
  assert.equal(primaryOk, primaryTotal);
  assert.equal(variantOk, variantTotal);
  assert.ok(primaryTotal > 0, "expected some multi-token primaries in the sample");
  assert.ok(minPrimary >= 80, `min primary score ${minPrimary}`);
  assert.ok(minVariant >= 80, `min variant score ${minVariant}`);

  for (const row of singleTokenQueries) {
    assert.ok(row.score < 80, `single-token ${row.kind} ${JSON.stringify(row.q)} score=${row.score}`);
  }
  assert.ok(Array.isArray(singleTokenQueries));
});
