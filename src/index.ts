/**
 * unsc-sanctions-sdk – public entry point.
 *
 * Typed TypeScript SDK for the United Nations Security Council (UNSC)
 * Consolidated Sanctions List, built on the official XML published at
 * https://scsanctions.un.org/resources/xml/en/consolidated.xml.
 */
export {
  UNSCSanctionsClient,
  UNSC_BASE_URL,
  UNSC_LANGUAGES,
  DEFAULT_CACHE_TTL_MS,
  consolidatedXmlUrl,
} from "./client.js";
export { parseConsolidatedXml } from "./parser.js";
export {
  searchConsolidatedList,
  nameSimilarity,
  normalizeName,
  normalizeIdentifier,
  expandParentheticalNameForms,
  classifyParentheticalSegment,
  DEFAULT_MIN_SCORE,
  MAX_NAME_LENGTH,
} from "./search.js";
export type { ParentheticalKind } from "./search.js";
export {
  canonicalizeNameToken,
  TRANSLITERATION_SYNONYM_GROUPS,
  TRANSLITERATION_REWRITE_RULES,
} from "./transliteration.js";
export { UNSCError, UNSCHTTPError, UNSCValidationError } from "./errors.js";
export type {
  UnscLanguage,
  UnscRecordType,
  UnscAliasQuality,
  UnscAlias,
  UnscAddress,
  UnscPlace,
  UnscDateOfBirthType,
  UnscDateOfBirth,
  UnscDocument,
  UnscIndividual,
  UnscEntity,
  UnscRecord,
  UnscListMetadata,
  UnscConsolidatedList,
  UnscSearchParams,
  UnscMatchedField,
  UnscSearchMatch,
  UnscSearchResponse,
  UNSCSanctionsClientOptions,
} from "./types.js";
