/**
 * Live recall lock: sample listed records and confirm primary names plus common
 * variants (case, aliases, reorder, first+last) still clear minScore 80.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { UNSCSanctionsClient, searchConsolidatedList } from "../../dist/index.js";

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

test("live sample of 50 listed records keeps primary and variant recall at minScore 80", async () => {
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
      variantTotal++;
      const res = searchConsolidatedList(list, { name: q, limit: 8 });
      const hit = res.matches.find((m) => m.referenceNumber === rec.referenceNumber);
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
});
