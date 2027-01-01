/**
 * unsc-sanctions-sdk – parser for the official UNSC Consolidated List XML.
 */
import * as cheerio from "cheerio";
import { UNSCError } from "./errors.js";
/** Collapses all whitespace runs (including newlines used for XML wrapping) to single spaces and trims. */
function clean(text) {
    return (text ?? "").replace(/\s+/g, " ").trim();
}
function optional(text) {
    return text === "" ? undefined : text;
}
/** Direct children of `el` with the given tag name. */
function children($, el, tag) {
    return el.children(tag);
}
/** Cleaned text of the first direct child with the given tag, or "" if absent. */
function childText($, el, tag) {
    return clean(children($, el, tag).first().text());
}
/** Non-empty cleaned text of every `<VALUE>` inside each direct child `tag`. */
function values($, el, tag) {
    const out = [];
    children($, el, tag)
        .children("VALUE")
        .each((_, v) => {
        const t = clean($(v).text());
        if (t)
            out.push(t);
    });
    return out;
}
function parseAliases($, el, tag) {
    const out = [];
    children($, el, tag).each((_, a) => {
        const alias = $(a);
        const name = childText($, alias, "ALIAS_NAME");
        // The feed contains empty placeholder aliases (<QUALITY /><ALIAS_NAME />); skip them.
        if (!name)
            return;
        const item = {
            quality: optional(childText($, alias, "QUALITY")) ?? null,
            name,
        };
        const note = childText($, alias, "NOTE");
        if (note)
            item.note = note;
        const dob = childText($, alias, "DATE_OF_BIRTH");
        if (dob)
            item.dateOfBirth = dob;
        const cob = childText($, alias, "CITY_OF_BIRTH");
        if (cob)
            item.cityOfBirth = cob;
        const ctry = childText($, alias, "COUNTRY_OF_BIRTH");
        if (ctry)
            item.countryOfBirth = ctry;
        out.push(item);
    });
    return out;
}
function parsePlaces($, el, tag) {
    const out = [];
    children($, el, tag).each((_, a) => {
        const place = $(a);
        const item = {};
        const map = [
            ["street", "STREET"],
            ["city", "CITY"],
            ["stateProvince", "STATE_PROVINCE"],
            ["zipCode", "ZIP_CODE"],
            ["country", "COUNTRY"],
            ["note", "NOTE"],
        ];
        for (const [key, xmlTag] of map) {
            const v = childText($, place, xmlTag);
            if (v)
                item[key] = v;
        }
        // Skip completely empty placeholder elements.
        if (Object.keys(item).length > 0)
            out.push(item);
    });
    return out;
}
function parseDatesOfBirth($, el) {
    const out = [];
    children($, el, "INDIVIDUAL_DATE_OF_BIRTH").each((_, d) => {
        const dob = $(d);
        const item = { typeOfDate: optional(childText($, dob, "TYPE_OF_DATE")) ?? null };
        const map = [
            ["date", "DATE"],
            ["year", "YEAR"],
            ["fromYear", "FROM_YEAR"],
            ["toYear", "TO_YEAR"],
            ["note", "NOTE"],
        ];
        for (const [key, xmlTag] of map) {
            const v = childText($, dob, xmlTag);
            if (v)
                item[key] = v;
        }
        // Skip empty placeholders (<TYPE_OF_DATE /> only).
        if (item.typeOfDate !== null || Object.keys(item).length > 1)
            out.push(item);
    });
    return out;
}
function parseDocuments($, el) {
    const out = [];
    children($, el, "INDIVIDUAL_DOCUMENT").each((_, d) => {
        const doc = $(d);
        const item = {};
        const map = [
            ["typeOfDocument", "TYPE_OF_DOCUMENT"],
            ["typeOfDocument2", "TYPE_OF_DOCUMENT2"],
            ["number", "NUMBER"],
            ["issuingCountry", "ISSUING_COUNTRY"],
            ["dateOfIssue", "DATE_OF_ISSUE"],
            ["dateOfExpiry", "DATE_OF_EXPIRY"],
            ["cityOfIssue", "CITY_OF_ISSUE"],
            ["countryOfIssue", "COUNTRY_OF_ISSUE"],
            ["note", "NOTE"],
        ];
        for (const [key, xmlTag] of map) {
            const v = childText($, doc, xmlTag);
            if (v)
                item[key] = v;
        }
        // Skip empty placeholder <INDIVIDUAL_DOCUMENT /> elements.
        if (Object.keys(item).length > 0)
            out.push(item);
    });
    return out;
}
function parseCommon($, rec) {
    const listedOn = childText($, rec, "LISTED_ON");
    const interpol = childText($, rec, "HAS_INTERPOL_LINK").toUpperCase();
    return {
        dataId: childText($, rec, "DATAID"),
        versionNum: childText($, rec, "VERSIONNUM"),
        unListType: childText($, rec, "UN_LIST_TYPE"),
        referenceNumber: childText($, rec, "REFERENCE_NUMBER"),
        listedOn,
        listedOnDate: listedOn.slice(0, 10),
        nameOriginalScript: optional(childText($, rec, "NAME_ORIGINAL_SCRIPT")),
        comments: optional(childText($, rec, "COMMENTS1")),
        hasInterpolLink: interpol === "YES",
        interpolLink: optional(childText($, rec, "INTERPOL_LINK")),
        listTypes: values($, rec, "LIST_TYPE"),
        lastDayUpdated: values($, rec, "LAST_DAY_UPDATED"),
        lastReviewedOn: values($, rec, "LAST_REVIEWED_ON"),
        sortKey: optional(childText($, rec, "SORT_KEY")) ?? null,
        sortKeyLastMod: optional(childText($, rec, "SORT_KEY_LAST_MOD")) ?? null,
    };
}
/** Drops keys whose value is `undefined` so optional fields are simply absent. */
function stripUndefined(obj) {
    for (const k of Object.keys(obj)) {
        if (obj[k] === undefined)
            delete obj[k];
    }
    return obj;
}
function parseIndividual($, node) {
    const rec = $(node);
    const firstName = childText($, rec, "FIRST_NAME");
    const secondName = optional(childText($, rec, "SECOND_NAME"));
    const thirdName = optional(childText($, rec, "THIRD_NAME"));
    const fourthName = optional(childText($, rec, "FOURTH_NAME"));
    const fullName = [firstName, secondName, thirdName, fourthName].filter(Boolean).join(" ");
    return stripUndefined({
        type: "Individual",
        ...parseCommon($, rec),
        firstName,
        secondName,
        thirdName,
        fourthName,
        fullName,
        gender: optional(childText($, rec, "GENDER")),
        titles: values($, rec, "TITLE"),
        designations: values($, rec, "DESIGNATION"),
        nationalities: values($, rec, "NATIONALITY"),
        aliases: parseAliases($, rec, "INDIVIDUAL_ALIAS"),
        addresses: parsePlaces($, rec, "INDIVIDUAL_ADDRESS"),
        datesOfBirth: parseDatesOfBirth($, rec),
        placesOfBirth: parsePlaces($, rec, "INDIVIDUAL_PLACE_OF_BIRTH"),
        documents: parseDocuments($, rec),
    });
}
function parseEntity($, node) {
    const rec = $(node);
    return stripUndefined({
        type: "Entity",
        ...parseCommon($, rec),
        name: childText($, rec, "FIRST_NAME"),
        aliases: parseAliases($, rec, "ENTITY_ALIAS"),
        addresses: parsePlaces($, rec, "ENTITY_ADDRESS"),
    });
}
/**
 * Cheerio's XML mode auto-closes unclosed tags, which would turn truncated
 * feeds into silently incomplete lists. Reject documents that are not
 * well-formed (balanced tags) before parsing.
 */
function assertWellFormedXml(xml) {
    const stripped = xml.replace(/<!--[\s\S]*?-->/g, "").replace(/<\?[\s\S]*?\?>/g, "");
    const stack = [];
    const tagRe = /<(\/)?([A-Za-z_][\w:.-]*)\b[^>]*?(\/)?\s*>/g;
    let match;
    while ((match = tagRe.exec(stripped)) !== null) {
        const closing = match[1];
        const name = match[2];
        const selfClosing = match[3];
        if (selfClosing)
            continue;
        if (closing) {
            const expected = stack.pop();
            if (expected !== name) {
                throw new UNSCError(`Cannot parse Consolidated List: malformed XML (unexpected </${name}>).`);
            }
            continue;
        }
        stack.push(name);
    }
    if (stack.length > 0) {
        throw new UNSCError("Cannot parse Consolidated List: truncated or malformed XML (unclosed elements).");
    }
}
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
export function parseConsolidatedXml(xml) {
    if (typeof xml !== "string" || !xml.trim()) {
        throw new UNSCError("Cannot parse Consolidated List: empty XML input.");
    }
    assertWellFormedXml(xml);
    const $ = cheerio.load(xml, { xmlMode: true });
    const root = $("CONSOLIDATED_LIST").first();
    if (root.length === 0) {
        throw new UNSCError("Cannot parse Consolidated List: root element <CONSOLIDATED_LIST> not found.");
    }
    const individuals = [];
    root
        .children("INDIVIDUALS")
        .children("INDIVIDUAL")
        .each((_, el) => {
        individuals.push(parseIndividual($, el));
    });
    const entities = [];
    root
        .children("ENTITIES")
        .children("ENTITY")
        .each((_, el) => {
        entities.push(parseEntity($, el));
    });
    const committees = [
        ...new Set([...individuals, ...entities].map((r) => r.unListType).filter(Boolean)),
    ].sort((a, b) => a.localeCompare(b));
    return {
        metadata: {
            dateGenerated: root.attr("dateGenerated") ?? "",
            individualCount: individuals.length,
            entityCount: entities.length,
            committees,
        },
        individuals,
        entities,
    };
}
//# sourceMappingURL=parser.js.map