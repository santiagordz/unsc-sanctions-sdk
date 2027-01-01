/**
 * BUG: Passing an empty, whitespace-only, or null `name` is coerced to
 * "no name" and returns the entire list with score:null instead of rejecting
 * the input or returning zero name matches.
 * Likely location: src/search.ts validateParams()/str() treating ""/null as undefined.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseConsolidatedXml, searchConsolidatedList, UNSCValidationError } from "../../dist/index.js";
import { fixture } from "../helpers.mjs";

const list = parseConsolidatedXml(fixture("consolidated_sample.xml"));

test("whitespace-only name is not silently converted into a full-list filter search", () => {
  for (const name of ["", "   ", "\t\n"]) {
    assert.throws(
      () => searchConsolidatedList(list, { name }),
      UNSCValidationError,
      `expected validation for name=${JSON.stringify(name)}`
    );
  }
});

test("null name is rejected instead of returning every record", () => {
  assert.throws(() => searchConsolidatedList(list, { name: null }), UNSCValidationError);
});
