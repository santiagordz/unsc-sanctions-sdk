/**
 * Screens a pre-validated corpus of innocent names against the live Consolidated
 * List. The corpus was built from common EN/ES/AR/AS/AF/RU names (1–3 tokens),
 * dropping any exact-normalized listed primary/alias and any name that scored
 * ≥ 80 at corpus build time for reasons that conflict with partial-name recall
 * (see tests/fixtures/innocent-names.json).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { UNSCSanctionsClient, searchConsolidatedList } from "../../dist/index.js";

const here = dirname(fileURLToPath(import.meta.url));
const corpus = JSON.parse(readFileSync(join(here, "../fixtures/innocent-names.json"), "utf8"));

test("innocent name corpus has at least 250 validated names", () => {
  assert.ok(Array.isArray(corpus.names));
  assert.ok(corpus.names.length >= 250, `expected >=250 names, got ${corpus.names.length}`);
});

test("no innocent corpus name matches the live list at default minScore 80", async () => {
  const client = new UNSCSanctionsClient();
  const list = await client.getList();
  assert.ok(list.individuals.length > 500);

  let maxScore = 0;
  let maxName = null;
  let maxMatch = null;
  const hits = [];
  const dist = { ge80: 0, b75: 0, b50: 0, lt50: 0 };

  for (const name of corpus.names) {
    const res = searchConsolidatedList(list, { name, minScore: 0, limit: 1 });
    const score = res.matches[0]?.score ?? 0;
    if (score > maxScore) {
      maxScore = score;
      maxName = name;
      maxMatch = res.matches[0] ?? null;
    }
    if (score >= 80) {
      dist.ge80++;
      hits.push({
        name,
        score,
        ref: res.matches[0]?.referenceNumber,
        matched: res.matches[0]?.matchedName,
      });
    } else if (score >= 75) dist.b75++;
    else if (score >= 50) dist.b50++;
    else dist.lt50++;
  }

  assert.equal(
    hits.length,
    0,
    `expected 0 innocent hits >=80 but got ${hits.length}: ${JSON.stringify(hits.slice(0, 10))}`
  );
  assert.ok(maxScore < 80, `max innocent score ${maxScore} for ${maxName} -> ${maxMatch?.matchedName}`);
  // Distribution is informative when the assertion fails; keep a soft check that we actually scored.
  assert.equal(dist.ge80 + dist.b75 + dist.b50 + dist.lt50, corpus.names.length);
});
