/**
 * Basic screening with unsc-sanctions-sdk.
 *
 * Run from the repository root:
 *   npm run example
 */
import {
  UNSCSanctionsClient,
  UNSCValidationError,
  parseConsolidatedXml,
  searchConsolidatedList,
} from "../dist/index.js";

const client = new UNSCSanctionsClient();

// 1. List metadata
const meta = await client.getMetadata();
console.log(
  "UNSC Consolidated List generated " + meta.dateGenerated + ": " +
    meta.individualCount + " individuals, " + meta.entityCount + " entities, " +
    meta.committees.length + " committees (" + meta.committees.join(", ") + ")"
);

// 2. Fuzzy name screening (default minScore 80)
const dawood = await client.search({ name: "Dawood Ibrahim" });
console.log("\n\"Dawood Ibrahim\": " + dawood.total + " matches");
for (const m of dawood.matches.slice(0, 5)) {
  console.log("  [" + m.referenceNumber + "] " + m.name + " | " + m.type + " | " + m.unListType + " | score " + m.score + " (via " + m.matchedOn + ": " + m.matchedName + ")");
}

// 3. Typo-tolerant screening restricted to entities
const let_ = await client.search({ name: "Lashkar e Taiba", type: "Entity", limit: 3 });
console.log("\n\"Lashkar e Taiba\" (entities): " + let_.total + " matches");
for (const m of let_.matches) {
  console.log("  [" + m.referenceNumber + "] " + m.name + " | score " + m.score);
}

// 4. Filter-only search (no name): score is null
const dprk = await client.search({ committee: "DPRK", type: "Entity", limit: 5 });
console.log("\nDPRK entities: " + dprk.total + " total, showing " + dprk.count);
for (const m of dprk.matches) {
  console.log("  [" + m.referenceNumber + "] " + m.name + " | score " + m.score);
}

// 5. Lookups
const rec = await client.getByReferenceNumber("QDi.135");
if (rec && rec.type === "Individual") {
  console.log("\nQDi.135: " + rec.fullName + ", nationality " + rec.nationalities.join("/") + ", " + rec.aliases.length + " aliases, " + rec.documents.length + " documents");
}

// 6. Offline usage: parse XML yourself and screen it without network access
const xml = await client.getRawXml();
const offline = searchConsolidatedList(parseConsolidatedXml(xml), { documentNumber: "A-333602" });
console.log("\nOffline document lookup A-333602: " + offline.matches.map((m) => m.referenceNumber + " " + m.name).join(", "));

// 7. Invalid parameters throw UNSCValidationError
try {
  await client.search({ type: "Vessel" });
} catch (err) {
  if (err instanceof UNSCValidationError) {
    console.log("\nCaught validation error:", err.message);
  } else {
    throw err;
  }
}
