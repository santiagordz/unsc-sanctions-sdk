/**
 * unsc-sanctions-sdk – deterministic screening / search engine.
 */

import { UNSCValidationError } from "./errors.js";
import { canonicalizeNameToken } from "./transliteration.js";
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
 * Arabic/Hebrew vowel marks, lower-cases, strips parenthetical segments, and
 * turns remaining punctuation into spaces.
 *
 * Parenthetical *content* from listed names is recovered separately via
 * {@link expandParentheticalNameForms} (outer text + each `(…)` segment as its
 * own candidate). Stripping here keeps loose punctuation like `CO.)` consistent
 * and avoids injecting `(BK CO.)` into a single-string compare.
 */
export function normalizeName(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f\u064b-\u065f\u0670\u06d6-\u06ed]/g, "")
    .replace(/[\u0640]/g, "") // Arabic tatweel
    .toLowerCase()
    // Drop parentheticals for single-string tokenization; see expandParentheticalNameForms.
    .replace(/\([^)]*\)/g, " ")
    // Orphan / unbalanced punctuation left after a partial copy (e.g. "CO.)").
    .replace(/[()[\]{}]/g, " ")
    // Keep letters joined across apostrophes (SAB'AWI → sabawi), then space other punctuation.
    .replace(/['\u2019\u02bc]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

/** Parentheticals that are list metadata / notes, not name aliases. */
function isMetadataParenthetical(inner: string): boolean {
  const t = inner.trim();
  if (!t) return true;
  return (
    /^(combat\s+name|previously\s+listed\s+as|low\s+quality|good\s+quality)$/i.test(t) ||
    /\b(passport|date of issue|date of birth|identity|identification number|documents?\s+have\s+been|confiscated)\b/i.test(
      t
    ) ||
    /^false\s+identity\b/i.test(t)
  );
}

/** Strip aka / original-script labels from one parenthetical piece. */
function cleanParentheticalPiece(piece: string): string {
  return piece
    .replace(
      /^(a\.?\s*k\.?\s*a\.?|aka|also known as|f\.?\s*k\.?\s*a\.?|formerly known as|original script)\s*:?\s*/i,
      ""
    )
    .trim();
}

/**
 * Split a listed name into matchable forms:
 * - text with parentheticals removed
 * - text with parentheticals inlined (for mid-name qualifiers like
 *   `LEADER (HONG KONG) INTERNATIONAL`; metadata notes are not inlined)
 * - each **trailing** parenthetical segment as its own alias (`;`-split,
 *   with `a.k.a.` / `original script` labels stripped; metadata notes dropped)
 *
 * Mid-name `(…)` content is not promoted to a standalone alias (avoids
 * `Hong Kong` alone matching a company whose legal name embeds that qualifier).
 */
export function expandParentheticalNameForms(name: string): string[] {
  const forms: string[] = [];
  const seen = new Set<string>();
  const add = (raw: string): void => {
    const t = raw.replace(/\s+/g, " ").trim();
    if (!t) return;
    const key = t.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    forms.push(t);
  };

  const stripped = name.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
  if (stripped) add(stripped);

  const parenRe = /\(([^)]*)\)/g;
  let m: RegExpExecArray | null;
  let hasEmbedded = false;
  while ((m = parenRe.exec(name)) !== null) {
    const after = name.slice(m.index + m[0].length);
    const trailing = !/[\p{L}\p{N}]/u.test(after);
    if (!trailing) {
      hasEmbedded = true;
      continue;
    }
    if (isMetadataParenthetical(m[1])) continue;
    for (const piece of m[1].split(/;/)) {
      const cleaned = cleanParentheticalPiece(piece);
      if (!cleaned || isMetadataParenthetical(cleaned)) continue;
      add(cleaned);
    }
  }

  // Mid-name qualifiers (e.g. LEADER (HONG KONG) INTERNATIONAL) stay searchable via
  // an inlined form. Trailing-only parentheses are already separate aliases above —
  // inlining those would turn "Abubakar (original script: …)" into a fake multi-token
  // exact match at 100.
  if (hasEmbedded) {
    const inlined = name
      .replace(/\(([^)]*)\)/g, (_full, inner: string) => {
        if (isMetadataParenthetical(inner)) return " ";
        const pieces = inner
          .split(/;/)
          .map(cleanParentheticalPiece)
          .filter((p) => p && !isMetadataParenthetical(p));
        return pieces.length > 0 ? ` ${pieces.join(" ")} ` : " ";
      })
      .replace(/\s+/g, " ")
      .trim();
    if (inlined && inlined.toLowerCase() !== stripped.toLowerCase()) add(inlined);
  }

  if (forms.length === 0) add(name);
  return forms;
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

/** Weak original-form 1-edit weight: below equality, cannot alone clear minScore 80. */
const WEAK_ONE_EDIT_SIM = 0.72;

/** Tokens shorter than or equal to this never receive original-form 1-edit tolerance. */
const MIN_ONE_EDIT_TOKEN_LEN = 6;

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

/**
 * Particles that commonly fuse with the following name token
 * (`abu bakr` ↔ `abubakar`). Only `abu` is joinable: `abd`/`abdul` stay separate
 * (they already share a synonym) so reorder/partial queries over `Abdul X Y`
 * keep matching the unjoined listed form. `bin`/`ibn` stay separate so
 * laden/ladin synonyms still apply to the content token itself.
 */
const JOINABLE_PARTICLES = ["abu"] as const;

/**
 * Corporate / legal suffixes treated like particles: non-informative for coverage
 * and never enough alone for a strong hit after the single-content product rule.
 */
const CORPORATE_SUFFIXES = new Set([
  "co",
  "ltd",
  "llc",
  "inc",
  "corp",
  "corporation",
  "company",
  "limited",
  "plc",
  "gmbh",
  "sa",
  "sas",
  "nv",
  "bv",
  "ag",
  "pty",
  "pvt",
  "lp",
  "llp",
]);

/**
 * Particles that, when written in the query, must be matched for coverage
 * (`abu` / `bin` / `ibn`). They still do **not** count as content words for the
 * ≤79 product-rule cap.
 */
const QUERY_REQUIRED_PARTICLES = new Set(["abu", "bin", "ibn"]);

function isParticle(token: string): boolean {
  return NAME_PARTICLES.has(token);
}

function isCorporateSuffix(token: string): boolean {
  return CORPORATE_SUFFIXES.has(token);
}

function isNonContent(token: string): boolean {
  return isParticle(token) || isCorporateSuffix(token);
}

function isRequiredQueryParticle(token: string): boolean {
  return QUERY_REQUIRED_PARTICLES.has(token);
}

/**
 * Content words for the ≤79 product-rule cap: particles (`abu`/`bin`/`ibn`/`al`/…)
 * and corporate suffixes are ignored. A lone content word is capped unless the
 * full query (particles included) boost-matches the candidate.
 */
function queryCapContentIndexes(tokens: string[]): number[] {
  const content = tokens
    .map((t, i) => ({ t, i }))
    .filter(({ t }) => !isParticle(t) && !isCorporateSuffix(t))
    .map(({ i }) => i);
  return content.length > 0 ? content : tokens.map((_, i) => i);
}

function isJoinableParticle(token: string): boolean {
  return (JOINABLE_PARTICLES as readonly string[]).includes(token);
}

/**
 * Normalize a token sequence so particle compounds compare in joined form:
 * `abu bakr` → `abubakr`, while `abubakar` stays one token (synonym-equal after
 * canonicalize). The joinable particle is synonym-canonicalized first so
 * `abdul rahman` and `abd rahman` both become `abdrahman`.
 */
function normalizeTokenSequence(tokens: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const next = tokens[i + 1];
    if (isJoinableParticle(t) && next && !isNonContent(next)) {
      out.push(canonicalizeNameToken(t) + next);
      i++;
      continue;
    }
    // `abd al rahman` / `abu al X`: joinable + particle + content → join outer content.
    const next2 = tokens[i + 2];
    if (
      isJoinableParticle(t) &&
      next &&
      isParticle(next) &&
      !isJoinableParticle(next) &&
      next2 &&
      !isNonContent(next2)
    ) {
      out.push(canonicalizeNameToken(t) + next2);
      i += 2;
      continue;
    }
    out.push(t);
  }
  return out;
}

type TokenMatchGrade = "none" | "weak" | "boost";

/** `bin` / `ibn` / `ben` are interchangeable patronymic particles. */
const PATRONYMIC_PARTICLES = new Set(["bin", "ibn", "ben"]);

/**
 * Pairwise token match for 1:1 alignment.
 * Boost-grade matches are exact equality or documented transliteration canonical
 * equality only. A single original-form edit is allowed as a weaker coverage match
 * when both tokens are longer than 5 letters — never after digraph rewrites, and
 * never at boost weight (so it cannot alone clear minScore 80 or trigger ≥95).
 * Patronymic particles also boost-match across bin/ibn/ben.
 */
function tokenPairMatch(a: string, b: string): { similarity: number; grade: TokenMatchGrade } {
  if (a === b) return { similarity: 1, grade: "boost" };
  // Patronymic particles align across bin/ibn/ben so "Osama ibn Laden" ↔ "Usama bin Laden".
  if (PATRONYMIC_PARTICLES.has(a) && PATRONYMIC_PARTICLES.has(b)) {
    return { similarity: 1, grade: "boost" };
  }
  if (Math.min(a.length, b.length) < MIN_FUZZY_TOKEN_LEN) return { similarity: 0, grade: "none" };

  const ca = canonicalizeNameToken(a);
  const cb = canonicalizeNameToken(b);
  if (ca === cb) return { similarity: 0.96, grade: "boost" };

  // Original-form 1-edit only (before rewrites). Short tokens stay exact/canonical.
  if (
    a.length >= MIN_ONE_EDIT_TOKEN_LEN &&
    b.length >= MIN_ONE_EDIT_TOKEN_LEN &&
    levenshtein(a, b) === 1
  ) {
    const ratio = Math.min(a.length, b.length) / Math.max(a.length, b.length);
    if (ratio >= 0.7) return { similarity: WEAK_ONE_EDIT_SIM, grade: "weak" };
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
    .filter(({ t }) => !isNonContent(t))
    .map(({ i }) => i);
  return content.length > 0 ? content : tokens.map((_, i) => i);
}

/**
 * Query-side content for coverage: `abu` / `bin` / `ibn` written by the user
 * must be matched (otherwise `Bin Hassan` / `Abu Hassan` would clear 80 against
 * bare `Hassan`). Other particles and corporate suffixes stay optional.
 */
function queryCoverageContentIndexes(tokens: string[]): number[] {
  const content = tokens
    .map((t, i) => ({ t, i }))
    .filter(({ t }) => isRequiredQueryParticle(t) || !isNonContent(t))
    .map(({ i }) => i);
  return content.length > 0 ? content : tokens.map((_, i) => i);
}

/**
 * Score one already-normalized token sequence pair. `singleContentQuery` is
 * decided from pre-join content words excluding particles (product rule).
 * `kinshipParticleQuery` is true when the query includes `abu`/`bin`/`ibn`
 * (exact / full-boost multi-word exception vs bare-name cap).
 */
function scoreTokenSequences(
  qTokens: string[],
  cTokens: string[],
  singleContentQuery: boolean,
  kinshipParticleQuery: boolean
): number {
  const qIdx = queryCoverageContentIndexes(qTokens);
  const cIdx = contentTokenIndexes(cTokens);

  const qJoined = qTokens.join(" ");
  const cJoined = cTokens.join(" ");
  if (qJoined === cJoined) {
    if (!singleContentQuery) return 100;
    // Exact particle+name form (`Abu Omar`) clears; `ABZAR CO` / `Al Omar` stay capped.
    return kinshipParticleQuery ? 100 : 79;
  }

  if (singleContentQuery) {
    // Length gate uses the real content word, not a leading required particle.
    const contentOnly = contentTokenIndexes(qTokens);
    const only = qTokens[contentOnly[0]] ?? qTokens[0];
    if (!only || only.length < MIN_FUZZY_TOKEN_LEN) return 0;
  }

  const aligned = alignTokens(qTokens, cTokens);
  const queryCovered = new Array<boolean>(qTokens.length).fill(false);
  const candidateCovered = new Array<boolean>(cTokens.length).fill(false);
  const queryBoost = new Array<boolean>(qTokens.length).fill(false);
  const candidateBoost = new Array<boolean>(cTokens.length).fill(false);
  let strongSum = 0;
  let strongCount = 0;
  let contentBoost = 0;
  for (const pair of aligned) {
    if (pair.grade === "none" || pair.similarity <= 0) continue;
    queryCovered[pair.queryIndex] = true;
    candidateCovered[pair.candidateIndex] = true;
    if (pair.grade === "boost") {
      queryBoost[pair.queryIndex] = true;
      candidateBoost[pair.candidateIndex] = true;
    }
    // Particles align but are not match-quality evidence.
    const qTok = qTokens[pair.queryIndex];
    const cTok = cTokens[pair.candidateIndex];
    if (isParticle(qTok) || isParticle(cTok)) continue;
    strongSum += pair.similarity;
    strongCount++;
    if (pair.grade === "boost") contentBoost++;
  }

  const queryCoverage = qIdx.filter((i) => queryCovered[i]).length / qIdx.length;
  const candidateCoverage = cIdx.filter((i) => candidateCovered[i]).length / cIdx.length;
  const queryBoostCoverage = qIdx.filter((i) => queryBoost[i]).length / qIdx.length;
  const boostCandidateCoverage = cIdx.filter((i) => candidateBoost[i]).length / cIdx.length;
  const quality = strongCount === 0 ? 0 : strongSum / strongCount;
  const coverage =
    queryCoverage + candidateCoverage === 0
      ? 0
      : (2 * queryCoverage * candidateCoverage) / (queryCoverage + candidateCoverage);

  let score = quality * coverage;

  // Full abu/bin/ibn + content query boost-matched → multi-word structural hit
  // (Abu Omar↔ABU OMAR, Abu Mohammed↔Abu Muhammad). Bare / article / corporate
  // single-content queries stay capped (Bin Hassan↔Hassan, Al Omar, ABZAR CO).
  const allQueryTokensBoost =
    kinshipParticleQuery &&
    qTokens.length > 0 &&
    qTokens.every((_, i) => queryBoost[i]);

  if (singleContentQuery && !allQueryTokensBoost) {
    return Math.min(79, Math.round(score * 100));
  }

  // A 1-edit is never enough by itself: without a boost-grade content token
  // (exact or canonical), the score stays under the default minScore.
  if (contentBoost === 0) {
    return Math.min(79, Math.round(score * 100));
  }

  if (
    queryBoostCoverage === 1 &&
    qIdx.some((i) => qTokens[i].length >= MIN_FUZZY_TOKEN_LEN)
  ) {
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

function nameSimilarityCore(query: string, candidate: string): number {
  const q = normalizeName(query);
  const c = normalizeName(candidate);
  if (!q || !c) return 0;

  const qRaw = q.split(" ");
  const cRaw = c.split(" ");
  const qCapIdx = queryCapContentIndexes(qRaw);
  const singleContentQuery = qCapIdx.length === 1;
  const kinshipParticleQuery = qRaw.some(isRequiredQueryParticle);

  if (q === c) {
    if (!singleContentQuery) return 100;
    return kinshipParticleQuery ? 100 : 79;
  }

  const shortCapToken = qRaw[qCapIdx[0]];
  if (singleContentQuery && shortCapToken && shortCapToken.length < MIN_FUZZY_TOKEN_LEN) return 0;

  const joined = scoreTokenSequences(
    normalizeTokenSequence(qRaw),
    normalizeTokenSequence(cRaw),
    singleContentQuery,
    kinshipParticleQuery
  );
  const unjoined = scoreTokenSequences(qRaw, cRaw, singleContentQuery, kinshipParticleQuery);
  return Math.max(joined, unjoined);
}

/**
 * Computes a similarity score, 0–100, between a query name and a candidate name.
 * Both inputs are normalized internally.
 *
 * Design:
 * - Parenthetical segments in the candidate are expanded into separate forms
 *   (outer text + each `(…)` piece) and the best score is kept.
 * - Score is the max of abu-joined and unjoined alignments so `Abubakar`↔`Abu Bakr`
 *   still matches while `Omar` still aligns to the `omar` token inside `Abu Omar`.
 * - Align tokens 1:1; boost-grade pairs are exact or documented transliteration
 *   canonical equality. Original-form 1-edit cannot clear 80 alone.
 * - Particles (`abu`/`bin`/`ibn`/…) align and must match when written, but do not
 *   count as content words for the ≤79 cap and do not add quality.
 * - One content word is capped at 79 unless the full query (particles included)
 *   boost-matches a multi-token candidate (`Abu Omar`↔`ABU OMAR`).
 */
export function nameSimilarity(query: string, candidate: string): number {
  if (typeof query !== "string" || typeof candidate !== "string") {
    throw new UNSCValidationError("nameSimilarity arguments must be strings.", "name", query);
  }
  assertNameLength(query, "name");
  assertNameLength(candidate, "name");

  let best = 0;
  for (const qForm of expandParentheticalNameForms(query)) {
    for (const cForm of expandParentheticalNameForms(candidate)) {
      best = Math.max(best, nameSimilarityCore(qForm, cForm));
    }
  }
  return best;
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
  const out: Candidate[] = [];
  const seen = new Set<string>();
  const push = (name: string, field: UnscMatchedField): void => {
    for (const form of expandParentheticalNameForms(name)) {
      const key = `${field}\0${form.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ name: form, field });
    }
  };
  push(recordName(r), "name");
  for (const a of r.aliases) push(a.name, "alias");
  if (r.nameOriginalScript) push(r.nameOriginalScript, "originalScript");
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
