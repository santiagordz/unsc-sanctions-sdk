import { test } from "node:test";
import assert from "node:assert/strict";
import { UNSCSanctionsClient, UNSCError } from "../../dist/index.js";
import { fixture, mockFetch, xmlResponse } from "../helpers.mjs";

test("concurrent cold-cache calls share a single in-flight download", async () => {
  let starts = 0;
  const xml = fixture("consolidated_sample.xml");
  const fetchImpl = async () => {
    starts += 1;
    await new Promise((r) => setTimeout(r, 50));
    return xmlResponse(xml);
  };
  const client = new UNSCSanctionsClient({ fetch: fetchImpl });
  const [a, b, c] = await Promise.all([
    client.getList(),
    client.getMetadata(),
    client.search({ name: "Dawood Ibrahim" }),
  ]);
  assert.equal(starts, 1);
  assert.equal(a.individuals.length, 6);
  assert.equal(b.individualCount, 6);
  assert.equal(c.matches[0].referenceNumber, "QDi.135");
});

test("a failed first fetch does not poison later successful calls", async () => {
  let n = 0;
  const xml = fixture("consolidated_sample.xml");
  const fetchImpl = async () => {
    n += 1;
    if (n === 1) throw new TypeError("simulated network fail");
    return xmlResponse(xml);
  };
  const client = new UNSCSanctionsClient({ fetch: fetchImpl });
  await assert.rejects(() => client.getList(), UNSCError);
  const list = await client.getList();
  assert.equal(list.individuals.length, 6);
  assert.equal(n, 2);
});

test("a malformed first response does not poison later successful calls", async () => {
  let n = 0;
  const xml = fixture("consolidated_sample.xml");
  const fetchImpl = async () => {
    n += 1;
    if (n === 1) return new Response("<html>error</html>", { status: 200 });
    return xmlResponse(xml);
  };
  const client = new UNSCSanctionsClient({ fetch: fetchImpl });
  await assert.rejects(() => client.getList(), UNSCError);
  const list = await client.getList();
  assert.equal(list.individuals.length, 6);
  assert.equal(n, 2);
});

test("HTTP 5xx after a prior success is still raised on forceRefresh", async () => {
  const mock = mockFetch((_call, i) => (i === 0 ? undefined : new Response("boom", { status: 503 })));
  const client = new UNSCSanctionsClient({ fetch: mock.fetch });
  await client.getList();
  await assert.rejects(() => client.getList({ forceRefresh: true }), (e) => e.status === 503);
});

test("repeated searches reuse the cached list without extra fetches", async () => {
  const mock = mockFetch();
  const client = new UNSCSanctionsClient({ fetch: mock.fetch });
  await client.search({ name: "Dawood Ibrahim" });
  await client.search({ name: "Bosco Ntaganda" });
  await client.getByReferenceNumber("QDi.135");
  assert.equal(mock.calls.length, 1);
});
