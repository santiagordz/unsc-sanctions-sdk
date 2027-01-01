/**
 * unsc-sanctions-sdk – deterministic screening / search engine.
 */

import { UNSCValidationError } from "./errors.js";
import type {
  UnscConsolidatedList,
  UnscMatchedField,
  UnscRecord,
  UnscRecordType,
  UnscSearchMatch,
  UnscSearchParams,
  UnscSearchResponse,
} from "./types.js";

/** Default `minScore` applied when a `name` is given. */
export const DEFAULT_MIN_SCORE = 80;

/**
 * Maximum accepted length for name inputs to `nameSimilarity` / search.
 * 512 characters covers real UNSC person and entity names (typically under 200)
 * while rejecting pathological strings that make Levenshtein O(n·m) hang.
 */
export const MAX_NAME_LENGTH = 512;

/** Tokens shorter than this only match exactly; containment boosts require every query token to be at least this long. */
const MIN_FUZZY_TOKEN_LEN = 4;

const RECORD_TYPES: UnscRecordType[] = ["Individual", "Entity"];
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function assertNameLength(value: string, param: string): void {
  if (value.length > MAX_NAME_LENGTH) {
    throw new UNSCValidationError(
      `${param} exceeds maximum length of ${MAX_NAME_LENGTH} characters.`,
      param,
      value
    );
  }
}

// ─── Normalization ────────────────────────────────────────────────────────────

/**
 * Normalizes a name for comparison: Unicode NFKD, removes diacritics and
 * Arabic/Hebrew vowel marks, lower-cases, and turns punctuation into spaces.
 */
export function normalizeName(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f\u064b-\u065f\u0670\u06d6-\u06ed]/g, "")
    .replace(/[\u0640]/g, "") // Arabic tatweel
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

/** Normalizes an identifier (document number) by keeping only letters and digits. */
export function normalizeIdentifier(input: string): string {
  return input.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}

// ─── String similarity ────────────────────────────────────────────────────────

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const curr = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = curr;
  }
  return prev[b.length];
}

function jaro(a: string, b: string): number {
  if (a === b) return 1;
  if (!a.length || !b.length) return 0;
  const matchWindow = Math.max(0, Math.floor(Math.max(a.length, b.length) / 2) - 1);
  const aMatched = new Array<boolean>(a.length).fill(false);
  const bMatched = new Array<boolean>(b.length).fill(false);
  let matches = 0;
  for (let i = 0; i < a.length; i++) {
    const start = Math.max(0, i - matchWindow);
    const end = Math.min(i + matchWindow + 1, b.length);
    for (let j = start; j < end; j++) {
      if (bMatched[j] || a[i] !== b[j]) continue;
      aMatched[i] = true;
      bMatched[j] = true;
      matches++;
      break;
    }
  }
  if (matches === 0) return 0;
  let transpositions = 0;
  let k = 0;
  for (let i = 0; i < a.length; i++) {
    if (!aMatched[i]) continue;
    while (!bMatched[k]) k++;
    if (a[i] !== b[k]) transpositions++;
    k++;
  }
  transpositions /= 2;
  return (matches / a.length + matches / b.length + (matches - transpositions) / matches) / 3;
}

function jaroWinkler(a: string, b: string): number {
  const j = jaro(a, b);
  let prefix = 0;
  for (let i = 0; i < Math.min(4, a.length, b.length); i++) {
    if (a[i] === b[i]) prefix++;
    else break;
  }
  return j + prefix * 0.1 * (1 - j);
}

/** Similarity of two normalized strings, 0–1 (max of Jaro-Winkler and Levenshtein ratio). */
function stringSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  // Fuzzy scores on very short strings are unreliable (e.g. "lee"≈"let").
  if (Math.min(a.length, b.length) < MIN_FUZZY_TOKEN_LEN) return 0;
  const lev = 1 - levenshtein(a, b) / Math.max(a.length, b.length);
  return Math.max(jaroWinkler(a, b), lev);
}

/** Best similarity of a query token against candidate tokens (also allowing prefix matches). */
function bestTokenSimilarity(q: string, candidates: string[]): number {
  let best = 0;
  for (const c of candidates) {
    // Short tokens only match exactly; fuzzy matching them against longer tokens creates FPs.
    let s = q.length < MIN_FUZZY_TOKEN_LEN ? (q === c ? 1 : 0) : stringSimilarity(q, c);
    // A query token that is a prefix of a longer candidate token (e.g. "moham" / "mohammed").
    if (q.length >= MIN_FUZZY_TOKEN_LEN && c.length > q.length && c.startsWith(q)) {
      s = Math.max(s, 0.9);
    }
    if (s > best) best = s;
    if (best === 1) break;
  }
  return best;
}

function tokenScore(qTokens: string[], cTokens: string[]): number {
  let sum = 0;
  for (const q of qTokens) sum += bestTokenSimilarity(q, cTokens);
  return sum / qTokens.length;
}

/**
 * Computes a similarity score, 0–100, between a query name and a candidate name.
 * Both inputs are normalized internally. Exact matches score 100; a query whose
 * tokens all appear in the candidate (e.g. "Dawood Ibrahim" vs
 * "Dawood Ibrahim Kaskar") scores at least 95; typos are tolerated.
 */
export function nameSimilarity(query: string, candidate: string): number {
  if (typeof query !== "string" || typeof candidate !== "string") {
    throw new UNSCValidationError("nameSimilarity arguments must be strings.", "name", query);
  }
  assertNameLength(query, "name");
  assertNameLength(candidate, "name");

  const q = normalizeName(query);
  const c = normalizeName(candidate);
  if (!q || !c) return 0;
  if (q === c) return 100;

  const qTokens = q.split(" ");
  const cTokens = c.split(" ");
  // A short single-token query ("the", "a", "lee") must not score highly just because
  // that token appears inside a longer listed name; only exact full-string equality (above) matches.
  if (qTokens.length === 1 && q.length < MIN_FUZZY_TOKEN_LEN) return 0;

  const forward = tokenScore(qTokens, cTokens); // query tokens covered by candidate
  const backward = tokenScore(cTokens, qTokens); // candidate tokens covered by query
  // Harmonic mean: both directions must be strong. An asymmetric 0.75/0.25 blend let a
  // single shared given name ("John Smith" vs alias "John") score like a full match.
  const tokenBlend =
    forward + backward === 0 ? 0 : (2 * forward * backward) / (forward + backward);

  const joined = stringSimilarity(q.replace(/ /g, ""), c.replace(/ /g, ""));
  const full = stringSimilarity(q, c);
  // Gate whole-string similarity by the weaker token-coverage direction so Jaro-Winkler
  // prefix effects cannot override a missing surname / unmatched tokens.
  const coverageGate = Math.min(forward, backward);
  let score = Math.max(tokenBlend, Math.max(joined, full) * coverageGate);

  // Containment boosts only when every query token is long enough to be a meaningful name part.
  // Otherwise stopwords like "the" get boosted to ≥95 against aliases such as "The Base".
  const boostEligible = qTokens.every((t) => t.length >= MIN_FUZZY_TOKEN_LEN);

  // Query fully contained in candidate as a whole-token sequence, e.g. "dawood ibrahim" in "dawood ibrahim kaskar".
  if (boostEligible && (qTokens.length < cTokens.length || q !== c)) {
    const padded = ` ${c} `;
    if (padded.includes(` ${q} `) || padded.includes(` ${qTokens.slice().reverse().join(" ")} `)) {
      score = Math.max(score, 0.95);
    }
  }
  // All query tokens exactly present (any order).
  if (boostEligible && qTokens.every((t) => cTokens.includes(t))) {
    score = Math.max(score, qTokens.length === cTokens.length ? 0.98 : 0.95);
  }

  return Math.min(99, Math.round(score * 100));
}

// ─── Validation ───────────────────────────────────────────────────────────────

function normalizeType(type: string): UnscRecordType {
  const found = RECORD_TYPES.find((t) => t.toLowerCase() === type.trim().toLowerCase());
  if (!found) {
    throw new UNSCValidationError(
      `Invalid type "${type}". Expected one of: ${RECORD_TYPES.join(", ")}.`,
      "type",
      type
    );
  }
  return found;
}

function validateDate(value: string, param: string): string {
  if (!ISO_DATE.test(value) || Number.isNaN(Date.parse(value))) {
    throw new UNSCValidationError(`Invalid ${param} "${value}". Expected a date in YYYY-MM-DD format.`, param, value);
  }
  return value;
}

interface NormalizedParams {
  name?: string;
  type?: UnscRecordType;
  committee?: string;
  referenceNumber?: string;
  nationality?: string;
  country?: string;
  documentNumber?: string;
  listedAfter?: string;
  listedBefore?: string;
  minScore: number;
  limit?: number;
}

function validateParams(params: UnscSearchParams): NormalizedParams {
  if (params === null || typeof params !== "object") {
    throw new UNSCValidationError("Search parameters must be an object.", "params", params);
  }
  const out: NormalizedParams = { minScore: DEFAULT_MIN_SCORE };
  const str = (v: unknown, param: string): string | undefined => {
    if (v === undefined || v === null) return undefined;
    if (typeof v !== "string") throw new UNSCValidationError(`${param} must be a string.`, param, v);
    const t = v.trim();
    return t === "" ? undefined : t;
  };

  // `name` is required to be a real non-empty string when provided; do not coerce ""/null
  // into a filter-only search that returns the entire list with score:null.
  if (params.name !== undefined) {
    if (params.name === null || typeof params.name !== "string") {
      throw new UNSCValidationError("name must be a non-empty string.", "name", params.name);
    }
    assertNameLength(params.name, "name");
    const trimmed = params.name.trim();
    if (trimmed === "") {
      throw new UNSCValidationError("name must be a non-empty string.", "name", params.name);
    }
    out.name = trimmed;
  }

  const type = str(params.type, "type");
  if (type) out.type = normalizeType(type);

  const committee = str(params.committee, "committee");
  const unListType = str(params.unListType, "unListType");
  if (committee && unListType && committee.toLowerCase() !== unListType.toLowerCase()) {
    throw new UNSCValidationError(
      `committee ("${committee}") and unListType ("${unListType}") conflict; provide only one.`,
      "committee",
      committee
    );
  }
  out.committee = committee ?? unListType;
  out.referenceNumber = str(params.referenceNumber, "referenceNumber");
  out.nationality = str(params.nationality, "nationality");
  out.country = str(params.country, "country");
  const doc = str(params.documentNumber, "documentNumber");
  if (doc) {
    const norm = normalizeIdentifier(doc);
    if (!norm) throw new UNSCValidationError("documentNumber must contain letters or digits.", "documentNumber", doc);
    out.documentNumber = norm;
  }
  const after = str(params.listedAfter, "listedAfter");
  if (after) out.listedAfter = validateDate(after, "listedAfter");
  const before = str(params.listedBefore, "listedBefore");
  if (before) out.listedBefore = validateDate(before, "listedBefore");

  if (params.minScore !== undefined) {
    const m = params.minScore;
    if (typeof m !== "number" || !Number.isFinite(m) || m < 0 || m > 100) {
      throw new UNSCValidationError("minScore must be a number between 0 and 100.", "minScore", m);
    }
    out.minScore = m;
  }
  if (params.limit !== undefined) {
    const l = params.limit;
    if (typeof l !== "number" || !Number.isInteger(l) || l < 1) {
      throw new UNSCValidationError("limit must be a positive integer.", "limit", l);
    }
    out.limit = l;
  }
  return out;
}

// ─── Filters ──────────────────────────────────────────────────────────────────

function includesCI(haystack: string | undefined, needle: string): boolean {
  if (!haystack) return false;
  return normalizeName(haystack).includes(normalizeName(needle));
}

function recordName(r: UnscRecord): string {
  return r.type === "Individual" ? r.fullName : r.name;
}

function recordCountries(r: UnscRecord): string[] {
  const out: string[] = [];
  for (const a of r.addresses) if (a.country) out.push(a.country);
  if (r.type === "Individual") {
    out.push(...r.nationalities);
    for (const p of r.placesOfBirth) if (p.country) out.push(p.country);
    for (const d of r.documents) {
      if (d.issuingCountry) out.push(d.issuingCountry);
      if (d.countryOfIssue) out.push(d.countryOfIssue);
    }
  }
  return out;
}

function passesFilters(r: UnscRecord, p: NormalizedParams): boolean {
  if (p.type && r.type !== p.type) return false;
  if (p.committee && r.unListType.toLowerCase() !== p.committee.toLowerCase()) return false;
  if (p.referenceNumber && r.referenceNumber.toLowerCase() !== p.referenceNumber.toLowerCase()) return false;
  if (p.nationality) {
    if (r.type !== "Individual") return false;
    if (!r.nationalities.some((n) => includesCI(n, p.nationality!))) return false;
  }
  if (p.country && !recordCountries(r).some((c) => includesCI(c, p.country!))) return false;
  if (p.documentNumber) {
    if (r.type !== "Individual") return false;
    const hit = r.documents.some((d) => d.number && normalizeIdentifier(d.number).includes(p.documentNumber!));
    if (!hit) return false;
  }
  if (p.listedAfter && !(r.listedOnDate && r.listedOnDate >= p.listedAfter)) return false;
  if (p.listedBefore && !(r.listedOnDate && r.listedOnDate <= p.listedBefore)) return false;
  return true;
}

// ─── Search ───────────────────────────────────────────────────────────────────

interface Candidate {
  name: string;
  field: UnscMatchedField;
}

function candidatesFor(r: UnscRecord): Candidate[] {
  const out: Candidate[] = [{ name: recordName(r), field: "name" }];
  for (const a of r.aliases) out.push({ name: a.name, field: "alias" });
  if (r.nameOriginalScript) out.push({ name: r.nameOriginalScript, field: "originalScript" });
  return out;
}

/**
 * Searches a parsed Consolidated List. Pure and synchronous, suitable for
 * offline screening of a previously downloaded list.
 *
 * - With `name`: every record passing the filters is scored 0–100 against its
 *   primary name, aliases and original-script name; records scoring at least
 *   `minScore` (default 80) are returned, best score first.
 * - Without `name`: records passing the filters are returned in list order
 *   with `score: null`.
 *
 * @throws {UNSCValidationError} for invalid parameters.
 */
export function searchConsolidatedList(
  list: UnscConsolidatedList,
  params: UnscSearchParams = {}
): UnscSearchResponse {
  const p = validateParams(params);
  const records: UnscRecord[] = [...list.individuals, ...list.entities];
  const matches: UnscSearchMatch[] = [];

  for (const r of records) {
    if (!passesFilters(r, p)) continue;
    const base = {
      type: r.type,
      dataId: r.dataId,
      referenceNumber: r.referenceNumber,
      name: recordName(r),
      unListType: r.unListType,
      listedOn: r.listedOn,
      record: r,
    };
    if (!p.name) {
      matches.push({ ...base, score: null, matchedName: null, matchedOn: null });
      continue;
    }
    let best = -1;
    let bestCand: Candidate | undefined;
    for (const c of candidatesFor(r)) {
      const s = nameSimilarity(p.name, c.name);
      if (s > best) {
        best = s;
        bestCand = c;
      }
    }
    if (best >= p.minScore) {
      matches.push({ ...base, score: best, matchedName: bestCand?.name ?? null, matchedOn: bestCand?.field ?? null });
    }
  }

  if (p.name) {
    matches.sort(
      (a, b) => (b.score ?? 0) - (a.score ?? 0) || a.referenceNumber.localeCompare(b.referenceNumber)
    );
  }
  const total = matches.length;
  const limited = p.limit ? matches.slice(0, p.limit) : matches;
  return { count: limited.length, total, matches: limited, metadata: list.metadata };
}
