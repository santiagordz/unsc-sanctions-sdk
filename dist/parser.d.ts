/**
 * unsc-sanctions-sdk – parser for the official UNSC Consolidated List XML.
 */
import type { UnscConsolidatedList } from "./types.js";
/**
 * Parses the official UNSC Consolidated List XML into typed objects.
 *
 * Pure function: no network access. Empty placeholder elements (empty aliases,
 * addresses, places of birth, documents and dates of birth) are omitted, and
 * whitespace used to wrap long XML text is collapsed.
 *
 * @throws {UNSCError} if the input is not a `<CONSOLIDATED_LIST>` document,
 *   or if the XML is truncated / not well-formed.
 */
export declare function parseConsolidatedXml(xml: string): UnscConsolidatedList;
//# sourceMappingURL=parser.d.ts.map