import { test } from "node:test";
import assert from "node:assert/strict";
import * as sdk from "../../dist/index.js";

test("public entry exports the documented runtime surface", () => {
  assert.equal(typeof sdk.UNSCSanctionsClient, "function");
  assert.equal(typeof sdk.parseConsolidatedXml, "function");
  assert.equal(typeof sdk.searchConsolidatedList, "function");
  assert.equal(typeof sdk.nameSimilarity, "function");
  assert.equal(typeof sdk.normalizeName, "function");
  assert.equal(typeof sdk.normalizeIdentifier, "function");
  assert.equal(typeof sdk.consolidatedXmlUrl, "function");
  assert.equal(typeof sdk.UNSCError, "function");
  assert.equal(typeof sdk.UNSCHTTPError, "function");
  assert.equal(typeof sdk.UNSCValidationError, "function");
  assert.equal(sdk.DEFAULT_MIN_SCORE, 80);
  assert.equal(sdk.DEFAULT_CACHE_TTL_MS, 60 * 60 * 1000);
  assert.equal(sdk.UNSC_BASE_URL, "https://scsanctions.un.org");
  assert.deepEqual([...sdk.UNSC_LANGUAGES], ["en", "ar", "ch", "fr", "ru", "sp"]);
});

test("error classes are distinguishable by name and inheritance", () => {
  const base = new sdk.UNSCError("x");
  const http = new sdk.UNSCHTTPError(500, "y", "https://example.test");
  const validation = new sdk.UNSCValidationError("z", "param", 1);
  assert.ok(base instanceof Error);
  assert.ok(http instanceof sdk.UNSCError);
  assert.ok(validation instanceof sdk.UNSCError);
  assert.equal(http.status, 500);
  assert.equal(validation.param, "param");
  assert.equal(validation.value, 1);
});
