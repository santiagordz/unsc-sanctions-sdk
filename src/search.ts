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
    // Keep letters joined across apostrophes (SAB'AWI → sabawi), then space other punctuation.
    .replace(/['\u2019\u02bc]/g, "")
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

/** Minimum pairwise token similarity to count as a "strong" aligned match. */
const STRONG_TOKEN_SIM = 0.9;

/** Hard floor on token length ratio for any fuzzy / phonetic pair. */
const MIN_TOKEN_LEN_RATIO = 0.65;

/** Phonetic pairs also need lengths this close (blocks ming/mining). */
const MIN_PHONETIC_LEN_RATIO = 0.7;

/**
 * Phonetic pairs this close in length may participate in containment boosts
 * (Osama/Usama). Looser phonetic pairs (Hassan/Hussain) still align as strong
 * for base score but do not unlock the ≥95 boost alone.
 */
const MIN_BOOST_PHONETIC_LEN_RATIO = 0.95;

/**
 * Name particles that may appear in Arabic / Romance names. They can match each
 * other but do not dilute content-token coverage when left unmatched on one side.
 */
const NAME_PARTICLES = new Set([
  "bin",
  "bint",
  "ibn",
  "al",
  "el",
  "ul",
  "ud",
  "abd",
  "abu",
  "umm",
  "ben",
  "von",
  "van",
  "de",
  "da",
  "di",
  "del",
  "la",
  "le",
]);

/** Similarity of two normalized strings, 0–1 (max of Jaro-Winkler and Levenshtein ratio). */
function stringSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  // Fuzzy scores on very short strings are unreliable (e.g. "lee"≈"let").
  if (Math.min(a.length, b.length) < MIN_FUZZY_TOKEN_LEN) return 0;
  const lev = 1 - levenshtein(a, b) / Math.max(a.length, b.length);
  return Math.max(jaroWinkler(a, b), lev);
}

/**
 * Consonant-skeleton key for Arabic/Latin transliteration pairs
 * (mohammed≈muhammad, osama≈usama, taiba≈tayyiba) without a case blacklist.
 */
function nameTokenKey(token: string): string {
  const s = token
    .toLowerCase()
    .replace(/kh/g, "x")
    .replace(/gh/g, "g")
    .replace(/ph/g, "f")
    .replace(/sh/g, "s")
    .replace(/ch/g, "c")
    .replace(/qu/g, "k")
    .replace(/yy/g, "y")
    .replace(/y/g, "i");
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if ("aeiou".includes(ch)) {
      if (i === 0) out += "a";
      continue;
    }
    if (ch !== out[out.length - 1]) out += ch;
  }
  return out;
}

function isParticle(token: string): boolean {
  return NAME_PARTICLES.has(token);
}

type TokenMatchGrade = "none" | "phonetic" | "boost";

/**
 * Pairwise token match for 1:1 alignment.
 * Strong matches come from exact equality, tight 1-edit typos, or phonetic
 * transliteration with comparable lengths. Open-ended prefix matching is not
 * used (it caused Ming→MINING / John→JOHNSON false positives).
 * `boost` grade is exact / 1-edit / near-equal-length phonetic; looser phonetic
 * still counts as strong for the base score but not for containment boosts.
 */
function tokenPairMatch(a: string, b: string): { similarity: number; grade: TokenMatchGrade } {
  if (a === b) return { similarity: 1, grade: "boost" };
  if (Math.min(a.length, b.length) < MIN_FUZZY_TOKEN_LEN) return { similarity: 0, grade: "none" };
  const maxLen = Math.max(a.length, b.length);
  const ratio = Math.min(a.length, b.length) / maxLen;
  if (ratio < MIN_TOKEN_LEN_RATIO) return { similarity: 0, grade: "none" };

  if (nameTokenKey(a) === nameTokenKey(b) && ratio >= MIN_PHONETIC_LEN_RATIO) {
    return {
      similarity: 0.92,
      grade: ratio >= MIN_BOOST_PHONETIC_LEN_RATIO ? "boost" : "phonetic",
    };
  }

  const dist = levenshtein(a, b);
  const sim = stringSimilarity(a, b);
  // Tight character typos only (dawod/dawood, laden/ladin). Two-edit JW pairs like
  // martinez/marine stay below the strong floor.
  if (sim >= STRONG_TOKEN_SIM && dist <= 1 && ratio >= 0.7) {
    return { similarity: Math.max(sim, STRONG_TOKEN_SIM), grade: "boost" };
  }
  return { similarity: 0, grade: "none" };
}

interface TokenAlignment {
  queryIndex: number;
  candidateIndex: number;
  similarity: number;
  grade: TokenMatchGrade;
}

/** Greedy exclusive 1:1 alignment of query tokens to candidate tokens by descending similarity. */
function alignTokens(queryTokens: string[], candidateTokens: string[]): TokenAlignment[] {
  const pairs: TokenAlignment[] = [];
  for (let i = 0; i < queryTokens.length; i++) {
    for (let j = 0; j < candidateTokens.length; j++) {
      const match = tokenPairMatch(queryTokens[i], candidateTokens[j]);
      if (match.similarity > 0) {
        pairs.push({
          queryIndex: i,
          candidateIndex: j,
          similarity: match.similarity,
          grade: match.grade,
        });
      }
    }
  }
  pairs.sort(
    (a, b) =>
      b.similarity - a.similarity ||
      a.queryIndex - b.queryIndex ||
      a.candidateIndex - b.candidateIndex
  );
  const queryUsed = new Array<boolean>(queryTokens.length).fill(false);
  const candidateUsed = new Array<boolean>(candidateTokens.length).fill(false);
  const chosen: TokenAlignment[] = [];
  for (const pair of pairs) {
    if (queryUsed[pair.queryIndex] || candidateUsed[pair.candidateIndex]) continue;
    queryUsed[pair.queryIndex] = true;
    candidateUsed[pair.candidateIndex] = true;
    chosen.push(pair);
  }
  return chosen;
}

function contentTokenIndexes(tokens: string[]): number[] {
  const content = tokens
    .map((t, i) => ({ t, i }))
    .filter(({ t }) => !isParticle(t))
    .map(({ i }) => i);
  return content.length > 0 ? content : tokens.map((_, i) => i);
}

/**
 * Computes a similarity score, 0–100, between a query name and a candidate name.
 * Both inputs are normalized internally.
 *
 * Design:
 * - Align tokens 1:1; only strong pairs count (exact, 1-edit typo, or phonetic fold).
 * - Score = quality × harmonicMean(queryCoverage, candidateCoverage) over content tokens.
 * - Particles (bin/al/…) are optional and do not dilute coverage.
 * - Product rule: after normalize + dropping particles, a single-token query never scores
 *   above 79 — including exact equality with a one-word listed name/alias. It can still
 *   surface when the caller lowers minScore, but it is never a strong hit.
 * - Containment boost (≥95) requires full query content coverage and boost-grade candidate
 *   coverage (endpoints or ≥ 2/3). Loose phonetic pairs (Hassan/Hussain) do not unlock it.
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

  const qTokens = q.split(" ");
  const cTokens = c.split(" ");
  const qIdx = contentTokenIndexes(qTokens);
  const cIdx = contentTokenIndexes(cTokens);
  const singleContentQuery = qIdx.length === 1;

  // Product rule applies even to exact normalized equality of one-word names.
  if (q === c) return singleContentQuery ? 79 : 100;

  // A short single-token query ("the", "a", "lee") must not score highly just because
  // that token appears inside a longer listed name.
  if (singleContentQuery && qTokens[qIdx[0]].length < MIN_FUZZY_TOKEN_LEN) return 0;

  const aligned = alignTokens(qTokens, cTokens);
  const queryStrong = new Array<boolean>(qTokens.length).fill(false);
  const candidateStrong = new Array<boolean>(cTokens.length).fill(false);
  const candidateBoost = new Array<boolean>(cTokens.length).fill(false);
  let strongSum = 0;
  let strongCount = 0;
  for (const pair of aligned) {
    if (pair.similarity < STRONG_TOKEN_SIM) continue;
    queryStrong[pair.queryIndex] = true;
    candidateStrong[pair.candidateIndex] = true;
    if (pair.grade === "boost") candidateBoost[pair.candidateIndex] = true;
    strongSum += pair.similarity;
    strongCount++;
  }

  const queryCoverage = qIdx.filter((i) => queryStrong[i]).length / qIdx.length;
  const candidateCoverage = cIdx.filter((i) => candidateStrong[i]).length / cIdx.length;
  const boostCandidateCoverage = cIdx.filter((i) => candidateBoost[i]).length / cIdx.length;
  const quality = strongCount === 0 ? 0 : strongSum / strongCount;
  const coverage =
    queryCoverage + candidateCoverage === 0
      ? 0
      : (2 * queryCoverage * candidateCoverage) / (queryCoverage + candidateCoverage);

  let score = quality * coverage;

  if (singleContentQuery) {
    return Math.min(79, Math.round(score * 100));
  }

  // Multi-token containment boost. Full query content coverage alone is not enough.
  // Boost-grade candidate coverage (≥ 2/3) or boost-grade first+last endpoints required
  // so Hassan≈Hussain + Ali inside OMAR ALI HUSSAIN does not clear minScore by itself.
  if (queryCoverage === 1 && qIdx.some((i) => qTokens[i].length >= MIN_FUZZY_TOKEN_LEN)) {
    const first = cIdx[0];
    const last = cIdx[cIdx.length - 1];
    const endpointsMatched = candidateBoost[first] && candidateBoost[last];
    if (boostCandidateCoverage >= 2 / 3 || endpointsMatched) {
      const fullBoost =
        qIdx.length === cIdx.length && boostCandidateCoverage === 1 && candidateCoverage === 1;
      score = Math.max(score, fullBoost ? 0.98 : 0.95);
    }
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
