/**
 * Snapshot of every unique parenthetical segment on the live English list,
 * classified by classifyParentheticalSegment(). Future list changes or rule
 * edits show up as a fixture diff.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  classifyParentheticalSegment,
  expandParentheticalNameForms,
  nameSimilarity,
} from "../../dist/index.js";

const here = dirname(fileURLToPath(import.meta.url));
const fixture = JSON.parse(
  readFileSync(join(here, "../fixtures/parenthetical-segments.json"), "utf8")
);

test("fixture covers live unique parentheticals with stable kind counts", () => {
  assert.equal(fixture.uniqueSegmentCount, fixture.segments.length);
  assert.equal(fixture.segments.length, 124);
  assert.deepEqual(fixture.countsByKind, {
    alias_or_acronym: 108,
    location_or_branch: 1,
    list_marker: 6,
    document_or_date: 2,
    country_or_place: 7,
  });
});

test("every fixture segment still classifies to its recorded kind", () => {
  const mismatches = [];
  for (const row of fixture.segments) {
    const kind = classifyParentheticalSegment(row.inner);
    if (kind !== row.kind) mismatches.push({ inner: row.inner, expected: row.kind, actual: kind });
  }
  assert.equal(mismatches.length, 0, JSON.stringify(mismatches.slice(0, 10)));
});

test("location/country metadata are not promoted; real aliases still expand", () => {
  assert.deepEqual(
    expandParentheticalNameForms(
      "HANIFA MONEY EXCHANGE OFFICE (BRANCH LOCATED IN ALBU KAMAL, SYRIAN ARAB REPUBLIC)"
    ),
    ["HANIFA MONEY EXCHANGE OFFICE"]
  );
  assert.deepEqual(expandParentheticalNameForms("AL-HARAMAIN FOUNDATION (UNION OF THE COMOROS)"), [
    "AL-HARAMAIN FOUNDATION",
  ]);
  assert.deepEqual(expandParentheticalNameForms("AL-HARAMAIN FOUNDATION (PAKISTAN)"), [
    "AL-HARAMAIN FOUNDATION",
  ]);
  assert.ok(
    expandParentheticalNameForms(
      "أبو بكر البغدادي الحسيني القريشي (Abu Bakr al-Baghdadi al-Husayni al-Quraishi; Abu Bakr al-Baghdadi)"
    ).includes("Abu Bakr al-Baghdadi")
  );
  assert.ok(
    expandParentheticalNameForms("ISLAMIC STATE IN IRAQ AND THE LEVANT - KHORASAN (ISIL-K)").includes(
      "ISIL-K"
    )
  );
  assert.ok(nameSimilarity("ISIL-K", "ISLAMIC STATE IN IRAQ AND THE LEVANT - KHORASAN (ISIL-K)") >= 80);
  assert.ok(
    nameSimilarity(
      "Abu Bakr al-Baghdadi",
      "أبو بكر البغدادي الحسيني القريشي (Abu Bakr al-Baghdadi al-Husayni al-Quraishi; Abu Bakr al-Baghdadi)"
    ) >= 80
  );
});
