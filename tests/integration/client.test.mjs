import { test } from "node:test";
import assert from "node:assert/strict";
import {
  UNSCSanctionsClient,
  UNSCError,
  UNSCHTTPError,
  UNSCValidationError,
  UNSC_LANGUAGES,
  consolidatedXmlUrl,
} from "../../dist/index.js";
import { fixture, mockFetch, xmlResponse, ETAG, LAST_MODIFIED } from "../helpers.mjs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test("downloads and parses the list, exposing metadata with ETag and Last-Modified", async () => {
  const mock = mockFetch();
  const client = new UNSCSanctionsClient({ fetch: mock.fetch });
  const list = await client.getList();
  assert.equal(list.individuals.length, 6);
  assert.equal(list.entities.length, 3);
  assert.equal(mock.calls.length, 1);
  assert.equal(mock.calls[0].url, "https://scsanctions.un.org/resources/xml/en/consolidated.xml");
  assert.equal(mock.calls[0].headers["User-Agent"], "unsc-sanctions-sdk/0.1.1");

  const meta = await client.getMetadata();
  assert.equal(meta.dateGenerated, "2026-12-20T00:00:00.927Z");
  assert.equal(meta.individualCount, 6);
  assert.equal(meta.entityCount, 3);
  assert.equal(meta.language, "en");
  assert.equal(meta.etag, ETAG);
  assert.equal(meta.lastModified, LAST_MODIFIED);
  assert.equal(mock.calls.length, 1, "metadata reuses the cached list");
});

test("caches the list in memory within the TTL", async () => {
  const mock = mockFetch();
  const client = new UNSCSanctionsClient({ fetch: mock.fetch });
  await Promise.all([client.getList(), client.getIndividuals(), client.getEntities()]);
  await client.getCommittees();
  assert.equal(mock.calls.length, 1);
});

test("revalidates with If-None-Match after the TTL and reuses the cache on 304", async () => {
  const mock = mockFetch((call) => {
    if (call.headers["If-None-Match"]) return new Response(null, { status: 304 });
  });
  const client = new UNSCSanctionsClient({ fetch: mock.fetch, cacheTtlMs: 20 });
  const first = await client.getList();
  await sleep(40);
  const second = await client.getList();
  assert.equal(mock.calls.length, 2);
  assert.equal(mock.calls[1].headers["If-None-Match"], ETAG);
  assert.equal(second, first, "same cached object is returned after 304");

  // The 304 refreshes fetchedAt, so the next call within the TTL makes no request.
  await client.getList();
  assert.equal(mock.calls.length, 2);
});

test("replaces the cache when revalidation returns 200 with a new list", async () => {
  const updated = fixture("consolidated_sample.xml").replace("2026-12-20T00:00:00.927Z", "2026-12-22T00:00:00.000Z");
  const mock = mockFetch((call, i) => (i === 1 ? xmlResponse(updated, { etag: '"0xNEW"' }) : undefined));
  const client = new UNSCSanctionsClient({ fetch: mock.fetch, cacheTtlMs: 10 });
  await client.getList();
  await sleep(25);
  const list = await client.getList();
  assert.equal(mock.calls[1].headers["If-None-Match"], ETAG);
  assert.equal(list.metadata.dateGenerated, "2026-12-22T00:00:00.000Z");
  assert.equal(list.metadata.etag, '"0xNEW"');
});

test("forceRefresh bypasses the cache and does not send If-None-Match", async () => {
  const mock = mockFetch();
  const client = new UNSCSanctionsClient({ fetch: mock.fetch });
  await client.getList();
  await client.getList({ forceRefresh: true });
  assert.equal(mock.calls.length, 2);
  assert.equal(mock.calls[1].headers["If-None-Match"], undefined);
});

test("clearCache forces a new download", async () => {
  const mock = mockFetch();
  const client = new UNSCSanctionsClient({ fetch: mock.fetch });
  await client.getList();
  client.clearCache();
  await client.getList();
  assert.equal(mock.calls.length, 2);
  assert.equal(mock.calls[1].headers["If-None-Match"], undefined);
});

test("getRawXml returns the XML and supports other languages", async () => {
  const mock = mockFetch();
  const client = new UNSCSanctionsClient({ fetch: mock.fetch, language: "SP" });
  const xml = await client.getRawXml();
  assert.equal(xml, fixture("consolidated_sample.xml"));
  assert.equal(mock.calls[0].url, "https://scsanctions.un.org/resources/xml/sp/consolidated.xml");
  await client.getRawXml({ language: "ch" });
  assert.equal(mock.calls[1].url, "https://scsanctions.un.org/resources/xml/ch/consolidated.xml");
  await client.getRawXml();
  assert.equal(mock.calls.length, 2, "cached per language");
  assert.deepEqual([...UNSC_LANGUAGES], ["en", "ar", "ch", "fr", "ru", "sp"]);
  assert.equal(consolidatedXmlUrl("https://example.test/", "fr"), "https://example.test/resources/xml/fr/consolidated.xml");
});

test("looks up records by reference number and dataId", async () => {
  const mock = mockFetch();
  const client = new UNSCSanctionsClient({ fetch: mock.fetch });
  const a = await client.getByReferenceNumber("qdi.135");
  assert.equal(a.fullName, "DAWOOD IBRAHIM KASKAR");
  const b = await client.getByReferenceNumber(" CDe.001 ");
  assert.equal(b.type, "Entity");
  assert.equal(b.name, "ADF");
  assert.equal(await client.getByReferenceNumber("ZZz.999"), null);

  const c = await client.getByDataId(112138);
  assert.equal(c.referenceNumber, "QDi.135");
  const d = await client.getByDataId("114076");
  assert.equal(d.referenceNumber, "QDe.118");
  assert.equal(await client.getByDataId("0"), null);

  await assert.rejects(() => client.getByReferenceNumber(""), UNSCValidationError);
  await assert.rejects(() => client.getByDataId(""), UNSCValidationError);
});

test("returns individuals, entities, committees and nationalities", async () => {
  const mock = mockFetch();
  const client = new UNSCSanctionsClient({ fetch: mock.fetch });
  assert.equal((await client.getIndividuals()).length, 6);
  assert.equal((await client.getEntities()).length, 3);
  assert.deepEqual(await client.getCommittees(), ["Al-Qaida", "DRC", "SouthSudan"]);
  assert.deepEqual(await client.getNationalities(), [
    "Democratic Republic of the Congo",
    "Germany",
    "India",
    "Morocco",
    "South Sudan",
    "Tunisia",
  ]);
});

test("search delegates to the screening engine", async () => {
  const mock = mockFetch();
  const client = new UNSCSanctionsClient({ fetch: mock.fetch });
  const res = await client.search({ name: "Dawood Ibrahim" });
  assert.equal(res.matches[0].referenceNumber, "QDi.135");
  assert.ok(res.matches[0].score >= 95);
  assert.equal(res.metadata.individualCount, 6);
  const all = await client.search();
  assert.equal(all.total, 9);
});

test("throws UNSCHTTPError with status and url on HTTP errors", async () => {
  const mock = mockFetch(() => new Response("Unsupported regime, language, or route.", { status: 404 }));
  const client = new UNSCSanctionsClient({ fetch: mock.fetch });
  await assert.rejects(
    () => client.getList(),
    (err) =>
      err instanceof UNSCHTTPError &&
      err instanceof UNSCError &&
      err.status === 404 &&
      err.name === "UNSCHTTPError" &&
      err.url === "https://scsanctions.un.org/resources/xml/en/consolidated.xml"
  );

  const mock500 = mockFetch(() => new Response("boom", { status: 503 }));
  await assert.rejects(() => new UNSCSanctionsClient({ fetch: mock500.fetch }).getMetadata(), (e) => e.status === 503);
});

test("wraps network failures in UNSCError", async () => {
  const client = new UNSCSanctionsClient({
    fetch: async () => {
      throw new TypeError("fetch failed");
    },
  });
  await assert.rejects(() => client.getList(), (e) => e instanceof UNSCError && !(e instanceof UNSCHTTPError) && /Network error/.test(e.message));
});

test("throws UNSCError when the server returns something that is not the list", async () => {
  const mock = mockFetch(() => new Response("<html>error</html>", { status: 200 }));
  await assert.rejects(() => new UNSCSanctionsClient({ fetch: mock.fetch }).getList(), UNSCError);
});

test("validates constructor options", () => {
  assert.throws(() => new UNSCSanctionsClient({ language: "es" }), UNSCValidationError);
  assert.throws(() => new UNSCSanctionsClient({ language: "zh" }), UNSCValidationError);
  assert.throws(() => new UNSCSanctionsClient({ cacheTtlMs: -1 }), UNSCValidationError);
  assert.throws(() => new UNSCSanctionsClient({ baseUrl: "ftp://x" }), UNSCValidationError);
  assert.throws(() => new UNSCSanctionsClient({ fetch: 42 }), UNSCValidationError);
  const mock = mockFetch();
  const client = new UNSCSanctionsClient({ fetch: mock.fetch });
  return assert.rejects(() => client.getRawXml({ language: "cn" }), (e) => e instanceof UNSCValidationError && e.param === "language");
});

test("supports a custom baseUrl and userAgent", async () => {
  const mock = mockFetch();
  const client = new UNSCSanctionsClient({ fetch: mock.fetch, baseUrl: "https://mirror.example/", userAgent: "my-app/2.0" });
  await client.getList();
  assert.equal(mock.calls[0].url, "https://mirror.example/resources/xml/en/consolidated.xml");
  assert.equal(mock.calls[0].headers["User-Agent"], "my-app/2.0");
});
