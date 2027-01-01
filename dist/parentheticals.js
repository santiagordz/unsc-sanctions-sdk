/**
 * Classification of UNSC parenthetical name segments.
 *
 * Trailing `(…)` on listed names mix real aliases/acronyms with metadata
 * (branch notes, country qualifiers, document blurbs). Only
 * {@link ParentheticalKind} `"alias_or_acronym"` may be promoted to a
 * standalone search candidate.
 */
/**
 * English / official country and territory names used as trailing
 * parenthetical qualifiers on UNSC entity names (e.g. AL-HARAMAIN (PAKISTAN),
 * AL-HARAMAIN FOUNDATION (UNION OF THE COMOROS)). Matching is whole-segment
 * after normalize; prefer this table over length heuristics.
 */
const COUNTRY_OR_PLACE_NAMES = [
    "Afghanistan",
    "Albania",
    "Algeria",
    "Andorra",
    "Angola",
    "Antigua and Barbuda",
    "Argentina",
    "Armenia",
    "Australia",
    "Austria",
    "Azerbaijan",
    "Bahamas",
    "Bahrain",
    "Bangladesh",
    "Barbados",
    "Belarus",
    "Belgium",
    "Belize",
    "Benin",
    "Bhutan",
    "Bolivia",
    "Bosnia and Herzegovina",
    "Botswana",
    "Brazil",
    "Brunei Darussalam",
    "Bulgaria",
    "Burkina Faso",
    "Burundi",
    "Cabo Verde",
    "Cambodia",
    "Cameroon",
    "Canada",
    "Central African Republic",
    "Chad",
    "Chile",
    "China",
    "China, Hong Kong Special Administrative Region",
    "Colombia",
    "Comoros",
    "Congo",
    "Costa Rica",
    "Cote d'Ivoire",
    "Côte d'Ivoire",
    "Croatia",
    "Cuba",
    "Cyprus",
    "Czechia",
    "Czech Republic",
    "Democratic People's Republic of Korea",
    "Democratic Republic of the Congo",
    "Denmark",
    "Djibouti",
    "Dominica",
    "Dominican Republic",
    "Ecuador",
    "Egypt",
    "El Salvador",
    "Equatorial Guinea",
    "Eritrea",
    "Estonia",
    "Eswatini",
    "Ethiopia",
    "Fiji",
    "Finland",
    "France",
    "Gabon",
    "Gambia",
    "Georgia",
    "Germany",
    "Ghana",
    "Greece",
    "Grenada",
    "Guatemala",
    "Guinea",
    "Guinea-Bissau",
    "Guyana",
    "Haiti",
    "Holy See",
    "Honduras",
    "Hong Kong",
    "Hungary",
    "Iceland",
    "India",
    "Indonesia",
    "Iran",
    "Iraq",
    "Ireland",
    "Israel",
    "Italy",
    "Jamaica",
    "Japan",
    "Jordan",
    "Kazakhstan",
    "Kenya",
    "Kiribati",
    "Kuwait",
    "Kyrgyzstan",
    "Lao People's Democratic Republic",
    "Latvia",
    "Lebanon",
    "Lesotho",
    "Liberia",
    "Libya",
    "Liechtenstein",
    "Lithuania",
    "Luxembourg",
    "Madagascar",
    "Malawi",
    "Malaysia",
    "Maldives",
    "Mali",
    "Malta",
    "Marshall Islands",
    "Mauritania",
    "Mauritius",
    "Mexico",
    "Micronesia",
    "Moldova",
    "Monaco",
    "Mongolia",
    "Montenegro",
    "Morocco",
    "Mozambique",
    "Myanmar",
    "Namibia",
    "Nauru",
    "Nepal",
    "Netherlands",
    "New Zealand",
    "Nicaragua",
    "Niger",
    "Nigeria",
    "North Macedonia",
    "Norway",
    "Oman",
    "Pakistan",
    "Palau",
    "Panama",
    "Papua New Guinea",
    "Paraguay",
    "Peru",
    "Philippines",
    "Poland",
    "Portugal",
    "Qatar",
    "Republic of Korea",
    "Romania",
    "Russian Federation",
    "Russia",
    "Rwanda",
    "Saint Kitts and Nevis",
    "Saint Lucia",
    "Saint Vincent and the Grenadines",
    "Samoa",
    "San Marino",
    "Sao Tome and Principe",
    "Saudi Arabia",
    "Senegal",
    "Serbia",
    "Seychelles",
    "Sierra Leone",
    "Singapore",
    "Slovakia",
    "Slovenia",
    "Solomon Islands",
    "Somalia",
    "South Africa",
    "South Sudan",
    "Spain",
    "Sri Lanka",
    "State of Palestine",
    "Sudan",
    "Suriname",
    "Sweden",
    "Switzerland",
    "Syrian Arab Republic",
    "Syria",
    "Tajikistan",
    "Tanzania",
    "Thailand",
    "Timor-Leste",
    "Togo",
    "Tonga",
    "Trinidad and Tobago",
    "Tunisia",
    "Turkey",
    "Turkmenistan",
    "Tuvalu",
    "Uganda",
    "Ukraine",
    "Union of the Comoros",
    "United Arab Emirates",
    "United Kingdom",
    "United Republic of Tanzania",
    "United States of America",
    "United States",
    "Uruguay",
    "Uzbekistan",
    "Vanuatu",
    "Venezuela",
    "Viet Nam",
    "Vietnam",
    "Yemen",
    "Zambia",
    "Zimbabwe",
];
function normalizeCountryKey(input) {
    return input
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/['\u2019]/g, "")
        .replace(/\s+/g, " ")
        .trim();
}
const COUNTRY_OR_PLACE_KEYS = new Set(COUNTRY_OR_PLACE_NAMES.map(normalizeCountryKey));
/** Chinese short form for Hong Kong appearing mid-name in KPe.059. */
const NON_LATIN_PLACE_MARKERS = new Set(["香港"]);
/** Strip aka / original-script labels from one parenthetical piece. */
export function cleanParentheticalPiece(piece) {
    return piece
        .replace(/^(a\.?\s*k\.?\s*a\.?|aka|also known as|f\.?\s*k\.?\s*a\.?|formerly known as|original script)\s*:?\s*/i, "")
        .trim();
}
/**
 * Classify a raw parenthetical segment (or `;`-split piece).
 *
 * Order: document/date → list markers → location/branch phrases → whole-segment
 * country/place table → otherwise alias/acronym.
 */
export function classifyParentheticalSegment(inner) {
    const raw = inner.trim();
    if (!raw)
        return "list_marker";
    // Label-only markers (a.k.a. / formerly / original script with no payload).
    if (/^(a\.?\s*k\.?\s*a\.?|aka|also known as|f\.?\s*k\.?\s*a\.?|formerly(?:\s+known\s+as)?|original\s+script)\s*:?\s*$/i.test(raw)) {
        return "list_marker";
    }
    const cleaned = cleanParentheticalPiece(raw);
    const t = cleaned || raw;
    const key = normalizeCountryKey(t);
    if (/\b(passport|date of issue|date of birth|identification number|documents?\s+have\s+been|confiscated|expiry)\b/i.test(t) ||
        /^false\s+identity\b/i.test(t) ||
        /^born\b/i.test(t)) {
        return "document_or_date";
    }
    if (/^(combat\s+name|previously\s+listed\s+as|low\s+quality|good\s+quality)$/i.test(t) ||
        /^(iii?|iv|jr\.?|sr\.?|third|fourth|second|first)$/i.test(t) ||
        /^(ngo|npo)$/i.test(t) ||
        // Cross-reference to another UNSC id, e.g. (KPE.018)
        /^[a-z]{1,3}[ei]\.\d+$/i.test(t) ||
        // Known English gloss of a preceding transliterated word
        /^martyrs$/i.test(t)) {
        return "list_marker";
    }
    if (/^(branch|located|address)\b/i.test(t) ||
        /\b(branch\s+located|located\s+in|office\s+located)\b/i.test(t)) {
        return "location_or_branch";
    }
    if (COUNTRY_OR_PLACE_KEYS.has(key) || NON_LATIN_PLACE_MARKERS.has(t)) {
        return "country_or_place";
    }
    return "alias_or_acronym";
}
/** True when the segment must not become a standalone search alias. */
export function isMetadataParenthetical(inner) {
    return classifyParentheticalSegment(inner) !== "alias_or_acronym";
}
/**
 * Embedded mid-name `(…)` may still be inlined into the legal name when it is a
 * place qualifier (LEADER (HONG KONG) INTERNATIONAL). Document notes and list
 * markers are not inlined.
 */
export function shouldInlineParenthetical(inner) {
    const kind = classifyParentheticalSegment(inner);
    return kind === "alias_or_acronym" || kind === "country_or_place";
}
//# sourceMappingURL=parentheticals.js.map