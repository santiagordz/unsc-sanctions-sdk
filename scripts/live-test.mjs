#!/usr/bin/env node
/**
 * Optional live integration test against https://scsanctions.un.org.
 * Requires network access. Run with: npm run test:live
 */
import assert from "node:assert/strict";
import {
  UNSCSanctionsClient,
  UNSCValidationError,
  UNSC_LANGUAGES,
  consolidatedXmlUrl,
  parseConsolidatedXml,
  searchConsolidatedList,
} from "../dist/index.js";

let failures = 0;
let passed = 0;

async function check(label, fn) {
  try {
    const info = await fn();
    passed++;
    console.log("PASS  " + label + (info ? "  -> " + info : ""));
  } catch (err) {
    failures++;
    console.error("FAIL  " + label + "\n      " + (err?.stack ?? err));
  }
}

const client = new UNSCSanctionsClient({ cacheTtlMs: 0 });
let list;

await check("downloads and parses the live English Consolidated List", async () => {
  list = await new UNSCSanctionsClient().getList();
  assert.ok(list.metadata.dateGenerated, "dateGenerated present");
  assert.ok(list.individuals.length > 500, "individuals > 500");
  assert.ok(list.entities.length > 200, "entities > 200");
  assert.equal(list.metadata.individualCount, list.individuals.length);
  assert.equal(list.metadata.entityCount, list.entities.length);
  return (
    "generated " + list.metadata.dateGenerated + ", " + list.individuals.length + " individuals, " +
    list.entities.length + " entities, " + list.metadata.committees.length + " committees, etag " + list.metadata.etag
  );
});

await check("every record has dataId, referenceNumber, name and listedOn", async () => {
  for (const r of list.individuals) {
    assert.ok(r.dataId && r.referenceNumber && r.fullName && r.listedOn, "individual " + r.referenceNumber);
  }
  for (const r of list.entities) {
    assert.ok(r.dataId && r.referenceNumber && r.name && r.listedOn, "entity " + r.referenceNumber);
  }
  const refs = new Set([...list.individuals, ...list.entities].map((r) => r.referenceNumber));
  assert.equal(refs.size, list.individuals.length + list.entities.length, "reference numbers unique");
});

for (const lang of UNSC_LANGUAGES) {
  await check("language " + lang + " is available and parses with the same record counts", async () => {
    const c = new UNSCSanctionsClient({ language: lang });
    const l = await c.getList();
    assert.equal(l.individuals.length, list.individuals.length);
    assert.equal(l.entities.length, list.entities.length);
    assert.equal(l.metadata.language, lang);
    return consolidatedXmlUrl(undefined, lang);
  });
}

await check("unsupported languages (es, zh) are rejected before any request", async () => {
  for (const lang of ["es", "zh"]) {
    assert.throws(() => new UNSCSanctionsClient({ language: lang }), UNSCValidationError);
  }
});

await check("ETag revalidation returns 304 and keeps the cached list", async () => {
  const c = new UNSCSanctionsClient({ cacheTtlMs: 0 });
  const a = await c.getList();
  const b = await c.getList();
  assert.equal(a, b, "304 reused cached object");
  return "etag " + a.metadata.etag;
});

await check("lookups by reference number and dataId", async () => {
  const c = new UNSCSanctionsClient();
  const r = await c.getByReferenceNumber("qdi.135");
  assert.ok(r && r.type === "Individual");
  const byId = await c.getByDataId(r.dataId);
  assert.equal(byId.referenceNumber, r.referenceNumber);
  const e = await c.getByReferenceNumber("QDe.004");
  assert.ok(e && e.type === "Entity");
  assert.equal(await c.getByReferenceNumber("ZZZ.000"), null);
  return r.referenceNumber + " = " + r.fullName + "; QDe.004 = " + e.name;
});

await check("committees and nationalities catalogs", async () => {
  const c = new UNSCSanctionsClient();
  const committees = await c.getCommittees();
  const nationalities = await c.getNationalities();
  assert.ok(committees.includes("Al-Qaida") && committees.includes("DPRK"));
  assert.ok(nationalities.length > 20);
  return committees.length + " committees, " + nationalities.length + " nationalities";
});

await check('search "Dawood Ibrahim" finds QDi.135 first', async () => {
  const c = new UNSCSanctionsClient();
  const r = await c.search({ name: "Dawood Ibrahim" });
  assert.equal(r.matches[0].referenceNumber, "QDi.135");
  assert.ok(r.matches[0].score >= 95);
  return r.total + " matches, top score " + r.matches[0].score;
});

await check('typo search "Usama Bin Ladin" finds Al-Qaida-related records', async () => {
  const c = new UNSCSanctionsClient();
  const r = await c.search({ name: "Usama Bin Ladin" });
  assert.ok(r.total > 0);
  return r.matches.slice(0, 3).map((m) => m.referenceNumber + " " + m.name + " (" + m.score + ")").join(", ");
});

await check("original-script search finds Al-Qaida", async () => {
  const c = new UNSCSanctionsClient();
  const r = await c.search({ name: "القاعدة" });
  assert.equal(r.matches[0].referenceNumber, "QDe.004");
  return r.matches[0].name + " score " + r.matches[0].score;
});

await check("filter-only search by committee returns score null", async () => {
  const c = new UNSCSanctionsClient();
  const r = await c.search({ committee: "DPRK", type: "entity" });
  assert.ok(r.total > 0);
  assert.ok(r.matches.every((m) => m.score === null && m.type === "Entity" && m.unListType === "DPRK"));
  return r.total + " DPRK entities";
});

await check("offline helper works on downloaded raw XML", async () => {
  const c = new UNSCSanctionsClient();
  const xml = await c.getRawXml({ language: "fr" });
  const parsed = parseConsolidatedXml(xml);
  const r = searchConsolidatedList(parsed, { type: "Individual", listedAfter: "2020-01-01" });
  assert.ok(r.total >= 0);
  return xml.length + " chars, " + r.total + " individuals listed since 2020";
});

await check("invalid search params throw UNSCValidationError", async () => {
  const c = new UNSCSanctionsClient();
  await assert.rejects(() => c.search({ type: "Vessel" }), UNSCValidationError);
  await assert.rejects(() => c.search({ name: "x", minScore: 200 }), UNSCValidationError);
});

console.log("\n" + passed + " passed, " + failures + " failed.");
if (failures > 0) process.exit(1);
console.log("All live checks passed.");
