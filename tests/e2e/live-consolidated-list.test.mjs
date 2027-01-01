/**
 * Critical live flows against https://scsanctions.un.org.
 * Requires network. Run with: npm run test:e2e
 *
 * Migrated from scripts/live-test.mjs into the Testing Trophy e2e layer.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  UNSCSanctionsClient,
  UNSCValidationError,
  UNSC_LANGUAGES,
  consolidatedXmlUrl,
  parseConsolidatedXml,
  searchConsolidatedList,
} from "../../dist/index.js";

test("downloads and parses the live English Consolidated List", async () => {
  const list = await new UNSCSanctionsClient().getList();
  assert.ok(list.metadata.dateGenerated, "dateGenerated present");
  assert.ok(list.individuals.length > 500, "individuals > 500");
  assert.ok(list.entities.length > 200, "entities > 200");
  assert.equal(list.metadata.individualCount, list.individuals.length);
  assert.equal(list.metadata.entityCount, list.entities.length);
});

test("every live record has dataId, referenceNumber, name and listedOn", async () => {
  const list = await new UNSCSanctionsClient().getList();
  for (const r of list.individuals) {
    assert.ok(r.dataId && r.referenceNumber && r.fullName && r.listedOn, "individual " + r.referenceNumber);
  }
  for (const r of list.entities) {
    assert.ok(r.dataId && r.referenceNumber && r.name && r.listedOn, "entity " + r.referenceNumber);
  }
  const refs = new Set([...list.individuals, ...list.entities].map((r) => r.referenceNumber));
  assert.equal(refs.size, list.individuals.length + list.entities.length, "reference numbers unique");
});

test("README example search finds Dawood Ibrahim as QDi.135 first", async () => {
  const client = new UNSCSanctionsClient();
  const result = await client.search({ name: "Dawood Ibrahim", limit: 1 });
  assert.equal(result.matches[0].referenceNumber, "QDi.135");
  assert.ok(result.matches[0].score >= 95);
});

test("live original-script search finds Al-Qaida below the strong-match floor", async () => {
  const client = new UNSCSanctionsClient();
  assert.equal((await client.search({ name: "القاعدة" })).total, 0);
  const r = await client.search({ name: "القاعدة", minScore: 70 });
  assert.equal(r.matches[0].referenceNumber, "QDe.004");
  assert.equal(r.matches[0].score, 79);
});

test("live filter-only search by committee returns score null", async () => {
  const r = await new UNSCSanctionsClient().search({ committee: "DPRK", type: "entity" });
  assert.ok(r.total > 0);
  assert.ok(r.matches.every((m) => m.score === null && m.type === "Entity" && m.unListType === "DPRK"));
});

test("live lookup by reference number and dataId", async () => {
  const c = new UNSCSanctionsClient();
  const r = await c.getByReferenceNumber("qdi.135");
  assert.ok(r && r.type === "Individual");
  const byId = await c.getByDataId(r.dataId);
  assert.equal(byId.referenceNumber, r.referenceNumber);
});

test("unsupported languages are rejected before any live request", () => {
  for (const lang of ["es", "zh"]) {
    assert.throws(() => new UNSCSanctionsClient({ language: lang }), UNSCValidationError);
  }
});

test("ETag revalidation with cacheTtlMs 0 reuses the cached list object", async () => {
  const c = new UNSCSanctionsClient({ cacheTtlMs: 0 });
  const a = await c.getList();
  const b = await c.getList();
  assert.equal(a, b, "304 reused cached object");
});

test("offline helpers work on downloaded live raw XML", async () => {
  const c = new UNSCSanctionsClient();
  const xml = await c.getRawXml({ language: "en" });
  const parsed = parseConsolidatedXml(xml);
  const r = searchConsolidatedList(parsed, { type: "Individual", listedAfter: "2020-01-01" });
  assert.ok(parsed.individuals.length > 500);
  assert.ok(r.total >= 0);
});

test("published language URLs are well-formed", () => {
  for (const lang of UNSC_LANGUAGES) {
    assert.match(consolidatedXmlUrl(undefined, lang), new RegExp(`/xml/${lang}/consolidated\\.xml$`));
  }
});
