/**
 * Classification of UNSC parenthetical name segments.
 *
 * Trailing `(…)` on listed names mix real aliases/acronyms with metadata
 * (branch notes, country qualifiers, document blurbs). Only
 * {@link ParentheticalKind} `"alias_or_acronym"` may be promoted to a
 * standalone search candidate.
 */
export type ParentheticalKind = "alias_or_acronym" | "location_or_branch" | "country_or_place" | "list_marker" | "document_or_date";
/** Strip aka / original-script labels from one parenthetical piece. */
export declare function cleanParentheticalPiece(piece: string): string;
/**
 * Classify a raw parenthetical segment (or `;`-split piece).
 *
 * Order: document/date → list markers → location/branch phrases → whole-segment
 * country/place table → otherwise alias/acronym.
 */
export declare function classifyParentheticalSegment(inner: string): ParentheticalKind;
/** True when the segment must not become a standalone search alias. */
export declare function isMetadataParenthetical(inner: string): boolean;
/**
 * Embedded mid-name `(…)` may still be inlined into the legal name when it is a
 * place qualifier (LEADER (HONG KONG) INTERNATIONAL). Document notes and list
 * markers are not inlined.
 */
export declare function shouldInlineParenthetical(inner: string): boolean;
//# sourceMappingURL=parentheticals.d.ts.map