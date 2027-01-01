/**
 * BUG: Truncated or unclosed Consolidated List XML is parsed without throwing,
 * yielding a silently incomplete list. Compliance callers may screen against a
 * partial dataset and miss listed persons.
 * Likely location: src/parser.ts parseConsolidatedXml() — cheerio xmlMode load
 * does not require a well-formed complete document.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseConsolidatedXml, UNSCError } from "../../dist/index.js";
import { fixture } from "../helpers.mjs";

const full = fixture("consolidated_sample.xml");

test("truncated Consolidated List XML throws instead of returning a partial list", () => {
  const truncated = full.slice(0, 800);
  assert.throws(() => parseConsolidatedXml(truncated), UNSCError);
});

test("unclosed individual element throws instead of returning a partial list", () => {
  const malformed =
    '<?xml version="1.0"?><CONSOLIDATED_LIST dateGenerated="2026-01-01T00:00:00Z"><INDIVIDUALS><INDIVIDUAL><DATAID>1</DATAID><FIRST_NAME>JOHN</FIRST_NAME>';
  assert.throws(() => parseConsolidatedXml(malformed), UNSCError);
});
