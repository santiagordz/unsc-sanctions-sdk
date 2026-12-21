/**
 * unsc-sanctions-sdk – client for the official UNSC Consolidated List XML.
 *
 * Downloads https://scsanctions.un.org/resources/xml/{lang}/consolidated.xml
 * (a 302 redirect to the UN's Azure blob storage), caches it in memory with a
 * configurable TTL and revalidates with ETag / If-None-Match.
 */
import type { UnscConsolidatedList, UnscEntity, UnscIndividual, UnscLanguage, UnscListMetadata, UnscRecord, UnscSearchParams, UnscSearchResponse, UNSCSanctionsClientOptions } from "./types.js";
/** Default base URL of the UN sanctions file service. */
export declare const UNSC_BASE_URL = "https://scsanctions.un.org";
/**
 * Languages in which the Consolidated List XML is published (verified live).
 * Chinese is `ch` and Spanish is `sp`; `zh`, `cn` and `es` return HTTP 404.
 */
export declare const UNSC_LANGUAGES: readonly UnscLanguage[];
/** Default in-memory cache lifetime: 1 hour. */
export declare const DEFAULT_CACHE_TTL_MS: number;
/** Builds the official XML URL for a language. */
export declare function consolidatedXmlUrl(baseUrl?: string, language?: UnscLanguage | string): string;
/** Client for the UNSC Consolidated Sanctions List. */
export declare class UNSCSanctionsClient {
    readonly baseUrl: string;
    readonly language: UnscLanguage;
    readonly userAgent: string;
    readonly cacheTtlMs: number;
    private readonly fetchImpl;
    private readonly cache;
    private readonly inflight;
    constructor(options?: UNSCSanctionsClientOptions);
    private request;
    private download;
    private load;
    /**
     * Returns the parsed Consolidated List, using the in-memory cache while it is
     * fresh. When the cache has expired, the list is revalidated with
     * `If-None-Match`; a `304 Not Modified` reuses the cached copy.
     *
     * @param options.forceRefresh Skip the cache and download the list again.
     */
    getList(options?: {
        forceRefresh?: boolean;
    }): Promise<UnscConsolidatedList>;
    /**
     * Returns the raw XML of the Consolidated List. Uses the cached copy for the
     * client's language while fresh; a different `language` is downloaded directly.
     */
    getRawXml(options?: {
        language?: UnscLanguage | string;
        forceRefresh?: boolean;
    }): Promise<string>;
    /** Returns metadata about the list (generation date, counts, committees, ETag, Last-Modified). */
    getMetadata(): Promise<UnscListMetadata>;
    /** Returns all listed individuals. */
    getIndividuals(): Promise<UnscIndividual[]>;
    /** Returns all listed entities. */
    getEntities(): Promise<UnscEntity[]>;
    /** Finds a record by permanent reference number (case-insensitive), e.g. `QDi.135`. */
    getByReferenceNumber(referenceNumber: string): Promise<UnscRecord | null>;
    /** Finds a record by UN `DATAID`. */
    getByDataId(dataId: string | number): Promise<UnscRecord | null>;
    /** Returns the distinct sanctions regimes / committees (`UN_LIST_TYPE`) in the list, sorted. */
    getCommittees(): Promise<string[]>;
    /** Returns the distinct nationalities of listed individuals, sorted. */
    getNationalities(): Promise<string[]>;
    /**
     * Screens the Consolidated List. See {@link searchConsolidatedList} for the
     * matching rules. With `name`, results have a score 0–100 and default
     * `minScore` 80; without `name`, results have `score: null`.
     */
    search(params?: UnscSearchParams): Promise<UnscSearchResponse>;
    /** Clears the in-memory cache for all languages. */
    clearCache(): void;
}
//# sourceMappingURL=client.d.ts.map