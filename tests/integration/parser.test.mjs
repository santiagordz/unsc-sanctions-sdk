import { test } from "node:test";
import assert from "node:assert/strict";
import { parseConsolidatedXml, UNSCError } from "../../dist/index.js";
import { fixture } from "../helpers.mjs";

const list = parseConsolidatedXml(fixture("consolidated_sample.xml"));
const ind = (ref) => list.individuals.find((i) => i.referenceNumber === ref);
const ent = (ref) => list.entities.find((e) => e.referenceNumber === ref);

test("parses root metadata: dateGenerated, counts and committees", () => {
  assert.equal(list.metadata.dateGenerated, "2026-12-20T00:00:00.927Z");
  assert.equal(list.metadata.individualCount, 6);
  assert.equal(list.metadata.entityCount, 3);
  assert.equal(list.individuals.length, 6);
  assert.equal(list.entities.length, 3);
  assert.deepEqual(list.metadata.committees, ["Al-Qaida", "DRC", "SouthSudan"]);
});

test("parses an individual with all name parts, titles, aliases, addresses and documents", () => {
  const d = ind("QDi.135");
  assert.equal(d.type, "Individual");
  assert.equal(d.dataId, "112138");
  assert.equal(d.versionNum, "1");
  assert.equal(d.unListType, "Al-Qaida");
  assert.equal(d.firstName, "DAWOOD");
  assert.equal(d.secondName, "IBRAHIM");
  assert.equal(d.thirdName, "KASKAR");
  assert.equal(d.fourthName, undefined);
  assert.equal(d.fullName, "DAWOOD IBRAHIM KASKAR");
  assert.equal(d.listedOn, "2003-11-03");
  assert.equal(d.listedOnDate, "2003-11-03");
  assert.deepEqual(d.titles, ["Sheikh"]);
  assert.deepEqual(d.nationalities, ["India"]);
  assert.deepEqual(d.listTypes, ["UN List"]);
  assert.deepEqual(d.lastDayUpdated, ["2006-03-21", "2006-07-25", "2007-07-02", "2010-03-11", "2016-08-22", "2020-11-24"]);
  assert.deepEqual(d.lastReviewedOn, ["2010-05-20", "2020-11-24", "2024-11-07"]);
  assert.equal(d.hasInterpolLink, true);
  assert.match(d.interpolLink, /^https:\/\/www\.interpol\.int\//);
  assert.ok(d.comments.startsWith("Father"));
  assert.equal(d.aliases.length, 23);
  assert.deepEqual(d.aliases[0], { quality: "Good", name: "Dawood Ebrahim" });
  assert.ok(d.aliases.some((a) => a.quality === "Low" && a.name === "Hizrat"));
  assert.equal(d.addresses.length, 3);
  assert.deepEqual(d.addresses[0], { city: "Karachi", country: "Pakistan", note: "White House, Near Saudi Mosque, Clifton" });
  assert.deepEqual(d.datesOfBirth, [{ typeOfDate: "EXACT", date: "1955-12-26" }]);
  assert.deepEqual(d.placesOfBirth, [{ city: "Kher, Ratnagiri, Maharashtra", country: "India" }]);
  assert.ok(d.documents.length >= 10);
  assert.deepEqual(d.documents[0], {
    typeOfDocument: "Passport",
    number: "A-333602",
    issuingCountry: "India",
    dateOfIssue: "1985-06-04",
    cityOfIssue: "Bombay",
    countryOfIssue: "India",
    note: "passport subsequently revoked by the Government of India",
  });
  assert.equal(d.sortKey, null);
  assert.equal(d.sortKeyLastMod, null);
});

test("skips empty placeholder aliases, places of birth and documents", () => {
  const e = ind("CDi.001");
  assert.equal(e.fullName, "ERIC BADEGE");
  assert.equal(e.gender, "Male");
  assert.deepEqual(e.aliases, []);
  assert.deepEqual(e.placesOfBirth, []);
  assert.deepEqual(e.documents, []);
  assert.deepEqual(e.datesOfBirth, [{ typeOfDate: "EXACT", year: "1971" }]);
  assert.deepEqual(e.addresses, [{ country: "Rwanda", note: "as of early 2016" }]);
  assert.equal(e.secondName, "BADEGE");
  assert.equal(e.thirdName, undefined);
});

test("parses BETWEEN dates of birth, alias notes and designations", () => {
  const b = ind("CDi.030");
  assert.deepEqual(b.datesOfBirth, [{ typeOfDate: "BETWEEN", fromYear: "1973", toYear: "1974" }]);
  const lydia = b.aliases.find((a) => a.name === "Lydia");
  assert.deepEqual(lydia, { quality: "Low", name: "Lydia", note: "When he was part of APR." });
  assert.deepEqual(b.placesOfBirth, [{ city: "Bigogwe", country: "Rwanda" }]);

  const s = ind("SSi.001");
  assert.equal(s.listedOn, "2015-07-01-04:00");
  assert.equal(s.listedOnDate, "2015-07-01");
  assert.deepEqual(s.titles, ["Lieutenant General"]);
  assert.equal(s.designations.length, 2);
  assert.equal(s.designations[0], "Former Sudan People’s Liberation Army’s (SPLA) Sector One Commander");
  assert.deepEqual(s.placesOfBirth.map((p) => p.country), ["Sudan", "South Sudan"]);
  assert.equal(s.documents[1].number, "M6600000258472");
});

test("parses original-script names, alias birth details and postal codes", () => {
  const l = ind("QDi.062");
  assert.equal(l.nameOriginalScript, "محمد لكحل");
  const a = l.aliases.find((x) => x.name === "Lased Ben Heni");
  assert.equal(a.dateOfBirth, "1969-02-05");
  assert.equal(a.cityOfBirth, "Tripoli");
  assert.equal(a.countryOfBirth, "Libya");
  assert.ok(l.aliases.some((x) => x.note === "formerly listed as"));

  const z = ind("QDi.080");
  assert.deepEqual(z.nationalities, ["Germany", "Morocco"]);
  assert.ok(z.addresses.some((a) => a.zipCode === "21073"));
  assert.ok(z.documents.length >= 1);
});

test("parses entities with a.k.a./f.k.a. aliases and skips empty addresses", () => {
  const adf = ent("CDe.001");
  assert.equal(adf.type, "Entity");
  assert.equal(adf.name, "ADF");
  assert.equal(adf.dataId, "6908402");
  assert.equal(adf.aliases.length, 4);
  assert.deepEqual(adf.aliases[0], { quality: "a.k.a.", name: "Allied Democratic Forces" });
  assert.ok(adf.aliases.some((a) => a.quality === "f.k.a." && a.name === "NALU"));
  assert.deepEqual(adf.addresses, [{ stateProvince: "North Kivu", country: "Democratic Republic of the Congo" }]);

  const let_ = ent("QDe.118");
  assert.equal(let_.name, "LASHKAR-E-TAYYIBA");
  assert.deepEqual(let_.addresses, []);
  assert.ok(let_.aliases.length >= 20);

  const aq = ent("QDe.004");
  assert.equal(aq.nameOriginalScript, "القاعدة");
});

test("handles missing optional sections and minimal records", () => {
  const xml = `<?xml version="1.0"?><CONSOLIDATED_LIST dateGenerated="2026-01-01T00:00:00Z"><INDIVIDUALS><INDIVIDUAL><DATAID>1</DATAID><FIRST_NAME>JOHN</FIRST_NAME><FOURTH_NAME>DOE</FOURTH_NAME><REFERENCE_NUMBER>XXi.001</REFERENCE_NUMBER><UN_LIST_TYPE>Test</UN_LIST_TYPE><HAS_INTERPOL_LINK>NO</HAS_INTERPOL_LINK><INTERPOL_LINK /></INDIVIDUAL></INDIVIDUALS></CONSOLIDATED_LIST>`;
  const l = parseConsolidatedXml(xml);
  assert.equal(l.entities.length, 0);
  const j = l.individuals[0];
  assert.equal(j.fullName, "JOHN DOE");
  assert.equal(j.listedOn, "");
  assert.equal(j.hasInterpolLink, false);
  assert.equal(j.interpolLink, undefined);
  assert.deepEqual(j.aliases, []);
  assert.deepEqual(j.lastDayUpdated, []);
  assert.deepEqual(l.metadata.committees, ["Test"]);
});

test("throws UNSCError for non-Consolidated-List or empty input", () => {
  assert.throws(() => parseConsolidatedXml("<html><body>nope</body></html>"), UNSCError);
  assert.throws(() => parseConsolidatedXml(""), UNSCError);
  try {
    parseConsolidatedXml("   ");
  } catch (err) {
    assert.equal(err.name, "UNSCError");
    assert.ok(err instanceof Error);
  }
});
