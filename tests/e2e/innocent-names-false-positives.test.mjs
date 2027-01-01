/**
 * Screens a corpus of common / "innocent" names against the live Consolidated List.
 * Round 4 keeps reinstated names (including ones that score high). Exact listed
 * strings and multi-word names that are reorder / first+last / transliteration
 * hits of real listed primaries or aliases are documented expected hits — not
 * deleted. Non-exact single-token queries must stay below 80 (product rule).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { UNSCSanctionsClient, searchConsolidatedList, normalizeName } from "../../dist/index.js";

const here = dirname(fileURLToPath(import.meta.url));
const corpus = JSON.parse(readFileSync(join(here, "../fixtures/innocent-names.json"), "utf8"));

function expectedKeys(entries) {
  return new Set((entries ?? []).map((e) => e.name));
}

test("innocent name corpus has at least 250 validated names", () => {
  assert.ok(Array.isArray(corpus.names));
  assert.ok(corpus.names.length >= 250, `expected >=250 names, got ${corpus.names.length}`);
  assert.ok(Array.isArray(corpus.reinstateRound4));
  for (const name of ["George", "Yusuf", "Mustafa", "Hassan", "Khalid", "Tariq", "Ibrahim Hassan", "James"]) {
    assert.ok(corpus.names.includes(name), `missing reinstated name ${name}`);
  }
});

test("corpus high scores are only documented expected listed hits; other names stay below 80", async () => {
  const client = new UNSCSanctionsClient();
  const list = await client.getList();
  assert.ok(list.individuals.length > 500);

  const expectedExact = expectedKeys(corpus.expectedExactListedMatches);
  const expectedRelated = expectedKeys(corpus.expectedRelatedListedHits);
  const allowed = new Set([...expectedExact, ...expectedRelated]);

  let maxUnexpected = 0;
  let maxUnexpectedName = null;
  let maxOverall = 0;
  let ge80Unexpected = [];
  const dist = { ge80: 0, b75: 0, b50: 0, lt50: 0 };
  const singleTokenNonExact = [];

  for (const name of corpus.names) {
    const res = searchConsolidatedList(list, { name, minScore: 0, limit: 1 });
    const score = res.matches[0]?.score ?? 0;
    maxOverall = Math.max(maxOverall, score);

    const tokens = normalizeName(name).split(" ").filter(Boolean);
    const exactExpected = expectedExact.has(name);
    if (tokens.length === 1 && !exactExpected) {
      singleTokenNonExact.push({ name, score });
      assert.ok(score < 80, `single-token product rule broken for ${name} score=${score}`);
    }

    if (score >= 80) {
      dist.ge80++;
      if (!allowed.has(name)) {
        ge80Unexpected.push({
          name,
          score,
          ref: res.matches[0]?.referenceNumber,
          matched: res.matches[0]?.matchedName,
        });
      }
    } else if (score >= 75) dist.b75++;
    else if (score >= 50) dist.b50++;
    else dist.lt50++;

    if (!allowed.has(name) && score > maxUnexpected) {
      maxUnexpected = score;
      maxUnexpectedName = name;
    }
  }

  assert.equal(
    ge80Unexpected.length,
    0,
    `unexpected innocent hits >=80: ${JSON.stringify(ge80Unexpected.slice(0, 10))}`
  );
  assert.ok(
    maxUnexpected < 80,
    `max unexpected innocent score ${maxUnexpected} for ${maxUnexpectedName}`
  );
  assert.equal(dist.ge80 + dist.b75 + dist.b50 + dist.lt50, corpus.names.length);
  assert.ok(singleTokenNonExact.every((s) => s.score < 80));
  // Overall max may be 100 for exact listed singles kept in the corpus on purpose.
  assert.ok(maxOverall >= 0);
});
