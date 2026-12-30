/**
 * unsc-sanctions-sdk – client for the official UNSC Consolidated List XML.
 *
 * Downloads https://scsanctions.un.org/resources/xml/{lang}/consolidated.xml
 * (a 302 redirect to the UN's Azure blob storage), caches it in memory with a
 * configurable TTL and revalidates with ETag / If-None-Match.
 */

import { UNSCError, UNSCHTTPError, UNSCValidationError } from "./errors.js";
import { parseConsolidatedXml } from "./parser.js";
import { searchConsolidatedList } from "./search.js";
import type {
  UnscConsolidatedList,
  UnscEntity,
  UnscIndividual,
  UnscLanguage,
  UnscListMetadata,
  UnscRecord,
  UnscSearchParams,
  UnscSearchResponse,
  UNSCSanctionsClientOptions,
} from "./types.js";

/** Default base URL of the UN sanctions file service. */
export const UNSC_BASE_URL = "https://scsanctions.un.org";

/**
 * Languages in which the Consolidated List XML is published (verified live).
 * Chinese is `ch` and Spanish is `sp`; `zh`, `cn` and `es` return HTTP 404.
 */
export const UNSC_LANGUAGES: readonly UnscLanguage[] = ["en", "ar", "ch", "fr", "ru", "sp"];

/** Default in-memory cache lifetime: 1 hour. */
export const DEFAULT_CACHE_TTL_MS = 60 * 60 * 1000;

const VERSION = "0.1.1";
const DEFAULT_UA = `unsc-sanctions-sdk/${VERSION}`;

interface CacheEntry {
  xml: string;
  list: UnscConsolidatedList;
  etag?: string;
  lastModified?: string;
  fetchedAt: number;
}

/** Builds the official XML URL for a language. */
export function consolidatedXmlUrl(baseUrl: string = UNSC_BASE_URL, language: UnscLanguage | string = "en"): string {
  return `${baseUrl.replace(/\/+$/, "")}/resources/xml/${normalizeLanguage(language)}/consolidated.xml`;
}

function normalizeLanguage(language: unknown): UnscLanguage {
  if (typeof language !== "string") {
    throw new UNSCValidationError("language must be a string.", "language", language);
  }
  const lower = language.trim().toLowerCase();
  const found = UNSC_LANGUAGES.find((l) => l === lower);
  if (!found) {
    throw new UNSCValidationError(
      `Unsupported language "${language}". Supported languages: ${UNSC_LANGUAGES.join(", ")} (Chinese is "ch", Spanish is "sp").`,
      "language",
      language
    );
  }
  return found;
}

/** Client for the UNSC Consolidated Sanctions List. */
export class UNSCSanctionsClient {
  readonly baseUrl: string;
  readonly language: UnscLanguage;
  readonly userAgent: string;
  readonly cacheTtlMs: number;
  private readonly fetchImpl: typeof fetch;
  private readonly cache = new Map<UnscLanguage, CacheEntry>();
  private readonly inflight = new Map<UnscLanguage, Promise<CacheEntry>>();

  constructor(options: UNSCSanctionsClientOptions = {}) {
    if (options === null || typeof options !== "object") {
      throw new UNSCValidationError("Client options must be an object.", "options", options);
    }
    if (options.baseUrl !== undefined && (typeof options.baseUrl !== "string" || !/^https?:\/\//i.test(options.baseUrl))) {
      throw new UNSCValidationError("baseUrl must be an http(s) URL.", "baseUrl", options.baseUrl);
    }
    if (
      options.cacheTtlMs !== undefined &&
      (typeof options.cacheTtlMs !== "number" || !Number.isFinite(options.cacheTtlMs) || options.cacheTtlMs < 0)
    ) {
      throw new UNSCValidationError("cacheTtlMs must be a non-negative number.", "cacheTtlMs", options.cacheTtlMs);
    }
    if (options.fetch !== undefined && typeof options.fetch !== "function") {
      throw new UNSCValidationError("fetch must be a function.", "fetch", options.fetch);
    }
    this.baseUrl = (options.baseUrl ?? UNSC_BASE_URL).replace(/\/+$/, "");
    this.language = options.language === undefined ? "en" : normalizeLanguage(options.language);
    this.userAgent = options.userAgent ?? DEFAULT_UA;
    this.cacheTtlMs = options.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS;
    this.fetchImpl = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
  }

  private async request(language: UnscLanguage, headers: Record<string, string>): Promise<Response> {
    const url = consolidatedXmlUrl(this.baseUrl, language);
    try {
      return await this.fetchImpl(url, {
        method: "GET",
        headers: { "User-Agent": this.userAgent, Accept: "application/xml, text/xml, */*", ...headers },
        redirect: "follow",
      });
    } catch (err) {
      throw new UNSCError(`Network error while fetching ${url}: ${(err as Error)?.message ?? String(err)}`, {
        cause: err,
      });
    }
  }

  private async download(language: UnscLanguage, allowRevalidate: boolean): Promise<CacheEntry> {
    const cached = this.cache.get(language);
    const headers: Record<string, string> = {};
    if (allowRevalidate && cached?.etag) headers["If-None-Match"] = cached.etag;

    let res = await this.request(language, headers);

    if (res.status === 304 && cached) {
      const refreshed = { ...cached, fetchedAt: Date.now() };
      this.cache.set(language, refreshed);
      return refreshed;
    }
    if (res.status === 304) {
      // 304 without a cached copy: retry unconditionally.
      res = await this.request(language, {});
    }
    if (!res.ok) {
      throw new UNSCHTTPError(
        res.status,
        `Failed to download the UNSC Consolidated List (${language}): HTTP ${res.status} ${res.statusText}`.trim(),
        consolidatedXmlUrl(this.baseUrl, language)
      );
    }

    const xml = await res.text();
    const list = parseConsolidatedXml(xml);
    const etag = res.headers.get("etag") ?? undefined;
    const lastModified = res.headers.get("last-modified") ?? undefined;
    list.metadata.language = language;
    if (etag) list.metadata.etag = etag;
    if (lastModified) list.metadata.lastModified = lastModified;

    const entry: CacheEntry = { xml, list, etag, lastModified, fetchedAt: Date.now() };
    this.cache.set(language, entry);
    return entry;
  }

  private async load(language: UnscLanguage, forceRefresh: boolean): Promise<CacheEntry> {
    const cached = this.cache.get(language);
    if (!forceRefresh && cached && Date.now() - cached.fetchedAt < this.cacheTtlMs) {
      return cached;
    }
    const pending = this.inflight.get(language);
    if (pending && !forceRefresh) return pending;

    const promise = this.download(language, !forceRefresh).finally(() => {
      if (this.inflight.get(language) === promise) this.inflight.delete(language);
    });
    this.inflight.set(language, promise);
    return promise;
  }

  /**
   * Returns the parsed Consolidated List, using the in-memory cache while it is
   * fresh. When the cache has expired, the list is revalidated with
   * `If-None-Match`; a `304 Not Modified` reuses the cached copy.
   *
   * @param options.forceRefresh Skip the cache and download the list again.
   */
  async getList(options: { forceRefresh?: boolean } = {}): Promise<UnscConsolidatedList> {
    return (await this.load(this.language, options.forceRefresh === true)).list;
  }

  /**
   * Returns the raw XML of the Consolidated List. Uses the cached copy for the
   * client's language while fresh; a different `language` is downloaded directly.
   */
  async getRawXml(options: { language?: UnscLanguage | string; forceRefresh?: boolean } = {}): Promise<string> {
    const language = options.language === undefined ? this.language : normalizeLanguage(options.language);
    return (await this.load(language, options.forceRefresh === true)).xml;
  }

  /** Returns metadata about the list (generation date, counts, committees, ETag, Last-Modified). */
  async getMetadata(): Promise<UnscListMetadata> {
    return { ...(await this.getList()).metadata };
  }

  /** Returns all listed individuals. */
  async getIndividuals(): Promise<UnscIndividual[]> {
    return [...(await this.getList()).individuals];
  }

  /** Returns all listed entities. */
  async getEntities(): Promise<UnscEntity[]> {
    return [...(await this.getList()).entities];
  }

  /** Finds a record by permanent reference number (case-insensitive), e.g. `QDi.135`. */
  async getByReferenceNumber(referenceNumber: string): Promise<UnscRecord | null> {
    if (typeof referenceNumber !== "string" || !referenceNumber.trim()) {
      throw new UNSCValidationError("referenceNumber must be a non-empty string.", "referenceNumber", referenceNumber);
    }
    const target = referenceNumber.trim().toLowerCase();
    const list = await this.getList();
    return (
      [...list.individuals, ...list.entities].find((r) => r.referenceNumber.toLowerCase() === target) ?? null
    );
  }

  /** Finds a record by UN `DATAID`. */
  async getByDataId(dataId: string | number): Promise<UnscRecord | null> {
    if ((typeof dataId !== "string" && typeof dataId !== "number") || String(dataId).trim() === "") {
      throw new UNSCValidationError("dataId must be a non-empty string or number.", "dataId", dataId);
    }
    const target = String(dataId).trim();
    const list = await this.getList();
    return [...list.individuals, ...list.entities].find((r) => r.dataId === target) ?? null;
  }

  /** Returns the distinct sanctions regimes / committees (`UN_LIST_TYPE`) in the list, sorted. */
  async getCommittees(): Promise<string[]> {
    return [...(await this.getList()).metadata.committees];
  }

  /** Returns the distinct nationalities of listed individuals, sorted. */
  async getNationalities(): Promise<string[]> {
    const list = await this.getList();
    const set = new Set<string>();
    for (const i of list.individuals) for (const n of i.nationalities) set.add(n);
    return [...set].sort((a, b) => a.localeCompare(b));
  }

  /**
   * Screens the Consolidated List. See {@link searchConsolidatedList} for the
   * matching rules. With `name`, results have a score 0–100 and default
   * `minScore` 80; without `name`, results have `score: null`.
   */
  async search(params: UnscSearchParams = {}): Promise<UnscSearchResponse> {
    const list = await this.getList();
    return searchConsolidatedList(list, params);
  }

  /** Clears the in-memory cache for all languages. */
  clearCache(): void {
    this.cache.clear();
  }
}
