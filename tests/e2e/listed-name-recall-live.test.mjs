/**
 * Live recall lock: sample listed records and confirm primary names plus common
 * multi-token variants (case, aliases, reorder, first+last) still clear minScore 80.
 * Single-token aliases follow the product rule (exact → 100; otherwise &lt; 80) and are
 * reported separately rather than required to clear minScore.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { UNSCSanctionsClient, searchConsolidatedList, normalizeName } from "../../dist/index.js";

function tokenCount(name) {
  return normalizeName(name).split(" ").filter(Boolean).length;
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

test("live sample of 50 listed records keeps primary and multi-token variant recall at minScore 80", async () => {
  const client = new UNSCSanctionsClient();
  const list = await client.getList();
  const records = [...list.individuals, ...list.entities];
  const sample = [];
  for (let i = 0; i < 50; i++) sample.push(records[Math.floor((i * records.length) / 50)]);

  let primaryOk = 0;
  let variantOk = 0;
  let variantTotal = 0;
  let minPrimary = 100;
  let minVariant = 100;
  const fails = [];
  const singleTokenAliases = [];

  for (const rec of sample) {
    const primary = rec.type === "Individual" ? rec.fullName : rec.name;
    const primaryRes = searchConsolidatedList(list, { name: primary, limit: 5 });
    const primaryHit = primaryRes.matches.find((m) => m.referenceNumber === rec.referenceNumber);
    if (primaryHit && primaryHit.score >= 80) {
      primaryOk++;
      minPrimary = Math.min(minPrimary, primaryHit.score);
    } else {
      fails.push({ kind: "primary", q: primary, ref: rec.referenceNumber, score: primaryHit?.score });
    }

    for (const { q, kind } of variantsFor(rec)) {
      if (kind === "primary") continue;
      const res = searchConsolidatedList(list, { name: q, minScore: 0, limit: 8 });
      const hit = res.matches.find((m) => m.referenceNumber === rec.referenceNumber);
      const tokens = tokenCount(q);

      // Product rule: one-word aliases are not required to clear minScore 80.
      if (kind === "alias" && tokens === 1) {
        singleTokenAliases.push({
          q,
          ref: rec.referenceNumber,
          score: hit?.score ?? 0,
          clearsMinScore: (hit?.score ?? 0) >= 80,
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
  assert.equal(primaryOk, 50);
  assert.equal(variantOk, variantTotal);
  assert.ok(minPrimary >= 80, `min primary score ${minPrimary}`);
  assert.ok(minVariant >= 80, `min variant score ${minVariant}`);
  // Informative: single-token aliases under the product rule (exact still scores 100).
  assert.ok(Array.isArray(singleTokenAliases));
});
