/**
 * unsc-sanctions-sdk – public types.
 *
 * Modelled on the official UNSC Consolidated List XML
 * (https://scsanctions.un.org/resources/xml/en/consolidated.xml,
 * schema https://scsanctions.un.org/sc-sanctions.xsd).
 */
/**
 * Official UN languages in which the Consolidated List XML is published.
 * Verified live on 2026-12-21: `en`, `ar`, `ch` (Chinese), `fr`, `ru`, `sp` (Spanish).
 * Note that `zh`, `cn` and `es` return HTTP 404.
 */
export type UnscLanguage = "en" | "ar" | "ch" | "fr" | "ru" | "sp";
/** Record kind. */
export type UnscRecordType = "Individual" | "Entity";
/** Alias quality as published by the UN. */
export type UnscAliasQuality = "Good" | "Low" | "a.k.a." | "f.k.a." | (string & {});
/** An alias (`INDIVIDUAL_ALIAS` / `ENTITY_ALIAS`). */
export interface UnscAlias {
    /**
     * Alias quality: `Good` / `Low` for individuals, `a.k.a.` / `f.k.a.` for entities,
     * or `null` when the UN left it blank.
     */
    quality: UnscAliasQuality | null;
    /** Alias name. */
    name: string;
    note?: string;
    /** Alias-specific date of birth (individuals only). */
    dateOfBirth?: string;
    cityOfBirth?: string;
    countryOfBirth?: string;
}
/** An address (`INDIVIDUAL_ADDRESS` / `ENTITY_ADDRESS`). */
export interface UnscAddress {
    street?: string;
    city?: string;
    stateProvince?: string;
    zipCode?: string;
    country?: string;
    note?: string;
}
/** A place (used for places of birth). */
export interface UnscPlace {
    street?: string;
    city?: string;
    stateProvince?: string;
    zipCode?: string;
    country?: string;
    note?: string;
}
/** Type of a date of birth entry. */
export type UnscDateOfBirthType = "EXACT" | "APPROXIMATELY" | "BETWEEN" | (string & {});
/** A date of birth (`INDIVIDUAL_DATE_OF_BIRTH`). */
export interface UnscDateOfBirth {
    /** `EXACT`, `APPROXIMATELY`, `BETWEEN`, or `null` when blank. */
    typeOfDate: UnscDateOfBirthType | null;
    /** Full date, `YYYY-MM-DD`, when known. */
    date?: string;
    /** Year only, when only the year is known. */
    year?: string;
    /** Start of a `BETWEEN` range. */
    fromYear?: string;
    /** End of a `BETWEEN` range. */
    toYear?: string;
    note?: string;
}
/** An identity document (`INDIVIDUAL_DOCUMENT`). */
export interface UnscDocument {
    /** e.g. `Passport` or `National Identification Number`. */
    typeOfDocument?: string;
    /** Free-text document type used when `typeOfDocument` is absent (e.g. `FARDC ID`). */
    typeOfDocument2?: string;
    number?: string;
    issuingCountry?: string;
    dateOfIssue?: string;
    dateOfExpiry?: string;
    cityOfIssue?: string;
    countryOfIssue?: string;
    note?: string;
}
interface UnscRecordBase {
    /** Kind of record, derived from the XML section. */
    type: UnscRecordType;
    /** UN internal data identifier (`DATAID`). */
    dataId: string;
    /** `VERSIONNUM`. */
    versionNum: string;
    /** Sanctions regime / committee code (`UN_LIST_TYPE`), e.g. `Al-Qaida`, `DPRK`, `Taliban`. */
    unListType: string;
    /** Permanent reference number (`REFERENCE_NUMBER`), e.g. `QDi.135`, `CDe.001`. */
    referenceNumber: string;
    /**
     * Listing date as published (`LISTED_ON`). Usually `YYYY-MM-DD`, but a few
     * records use `YYYY-MM-DD-HH:MM` (e.g. `2015-07-01-04:00`).
     */
    listedOn: string;
    /** First 10 characters of {@link listedOn} (`YYYY-MM-DD`), convenient for date comparisons. */
    listedOnDate: string;
    /** Name in the original script (`NAME_ORIGINAL_SCRIPT`), e.g. Arabic. */
    nameOriginalScript?: string;
    /** Narrative comments (`COMMENTS1`). */
    comments?: string;
    /** Whether an INTERPOL-UN Security Council Special Notice exists (`HAS_INTERPOL_LINK` = YES). */
    hasInterpolLink: boolean;
    /** Link to the INTERPOL-UN Security Council Special Notice, when present. */
    interpolLink?: string;
    /** `LIST_TYPE/VALUE` values (currently always `UN List`). */
    listTypes: string[];
    /** Dates on which the entry was amended (`LAST_DAY_UPDATED/VALUE`). */
    lastDayUpdated: string[];
    /** Dates on which the entry was reviewed (`LAST_REVIEWED_ON/VALUE`). */
    lastReviewedOn: string[];
    aliases: UnscAlias[];
    addresses: UnscAddress[];
    /** `SORT_KEY` (empty in the current feed; `null` when blank). */
    sortKey: string | null;
    /** `SORT_KEY_LAST_MOD` (empty in the current feed; `null` when blank). */
    sortKeyLastMod: string | null;
}
/** A listed individual. */
export interface UnscIndividual extends UnscRecordBase {
    type: "Individual";
    /** Name 1 (`FIRST_NAME`). */
    firstName: string;
    /** Name 2 (`SECOND_NAME`). */
    secondName?: string;
    /** Name 3 (`THIRD_NAME`). */
    thirdName?: string;
    /** Name 4 (`FOURTH_NAME`). */
    fourthName?: string;
    /** `firstName secondName thirdName fourthName` joined with single spaces. */
    fullName: string;
    /** `Male` / `Female` (localized in non-English feeds), when published. */
    gender?: string;
    titles: string[];
    designations: string[];
    nationalities: string[];
    datesOfBirth: UnscDateOfBirth[];
    placesOfBirth: UnscPlace[];
    documents: UnscDocument[];
}
/** A listed entity or other group. */
export interface UnscEntity extends UnscRecordBase {
    type: "Entity";
    /** Entity name (`FIRST_NAME` in the XML). */
    name: string;
}
/** Either kind of listed record. */
export type UnscRecord = UnscIndividual | UnscEntity;
/** Metadata about a downloaded Consolidated List. */
export interface UnscListMetadata {
    /** `dateGenerated` attribute of the root element (ISO timestamp). */
    dateGenerated: string;
    individualCount: number;
    entityCount: number;
    /** Distinct `UN_LIST_TYPE` values present in the list, sorted. */
    committees: string[];
    /** Language of the feed that was parsed. */
    language?: UnscLanguage;
    /** `ETag` response header, when available. */
    etag?: string;
    /** `Last-Modified` response header, when available. */
    lastModified?: string;
}
/** The parsed Consolidated List. */
export interface UnscConsolidatedList {
    metadata: UnscListMetadata;
    individuals: UnscIndividual[];
    entities: UnscEntity[];
}
/** Parameters for {@link searchConsolidatedList} and `UNSCSanctionsClient.search()`. */
export interface UnscSearchParams {
    /**
     * Name to screen. Matched against the primary name, aliases and the name in
     * the original script, with Unicode/diacritic-insensitive fuzzy matching.
     */
    name?: string;
    /** Restrict to `Individual` or `Entity` (case-insensitive). */
    type?: UnscRecordType | string;
    /** Sanctions regime / committee (`UN_LIST_TYPE`), case-insensitive exact match, e.g. `DPRK`. */
    committee?: string;
    /** Alias of {@link committee}. */
    unListType?: string;
    /** Permanent reference number, case-insensitive exact match, e.g. `QDi.135`. */
    referenceNumber?: string;
    /** Nationality, case-insensitive substring match (individuals only). */
    nationality?: string;
    /**
     * Country, case-insensitive substring match against addresses, nationalities,
     * places of birth and document issuing countries.
     */
    country?: string;
    /** Identity document number; compared ignoring case, spaces and punctuation. */
    documentNumber?: string;
    /** Keep records listed on or after this date (`YYYY-MM-DD`). */
    listedAfter?: string;
    /** Keep records listed on or before this date (`YYYY-MM-DD`). */
    listedBefore?: string;
    /**
     * Minimum similarity score, 0–100. Only applies when `name` is given.
     * Defaults to {@link DEFAULT_MIN_SCORE} (80).
     */
    minScore?: number;
    /** Maximum number of matches to return (after sorting). */
    limit?: number;
}
/** Which name of a record produced the best score. */
export type UnscMatchedField = "name" | "alias" | "originalScript";
/** A single search result. */
export interface UnscSearchMatch {
    type: UnscRecordType;
    dataId: string;
    referenceNumber: string;
    /** Primary display name (individual full name or entity name). */
    name: string;
    /** Sanctions regime / committee (`UN_LIST_TYPE`). */
    unListType: string;
    listedOn: string;
    /**
     * Similarity score, 0–100, or `null` when the search had no `name`
     * (filter-only searches, where no name similarity is computed).
     */
    score: number | null;
    /** The record name/alias that produced the score, or `null` without `name`. */
    matchedName: string | null;
    /** Where {@link matchedName} came from, or `null` without `name`. */
    matchedOn: UnscMatchedField | null;
    /** The full parsed record. */
    record: UnscRecord;
}
/** Return type of `search()`. */
export interface UnscSearchResponse {
    /** Number of matches returned (after `limit`). */
    count: number;
    /** Total number of matches before `limit` was applied. */
    total: number;
    matches: UnscSearchMatch[];
    /** Metadata of the list that was searched. */
    metadata: UnscListMetadata;
}
/** Options for {@link UNSCSanctionsClient}. */
export interface UNSCSanctionsClientOptions {
    /** Base URL of the UN sanctions file service. Defaults to `https://scsanctions.un.org`. */
    baseUrl?: string;
    /** Language of the list to download. Defaults to `en`. */
    language?: UnscLanguage | string;
    /** `User-Agent` header to send. Defaults to `unsc-sanctions-sdk/<version>`. */
    userAgent?: string;
    /** How long a downloaded list stays cached in memory, in ms. Defaults to 1 hour. */
    cacheTtlMs?: number;
    /** Custom `fetch` implementation. Defaults to the global `fetch`. */
    fetch?: typeof fetch;
}
export {};
//# sourceMappingURL=types.d.ts.map