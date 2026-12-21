import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));

export function fixture(name) {
  return readFileSync(join(here, "fixtures", name), "utf8");
}

export const ETAG = '"0xTESTETAG1"';
export const LAST_MODIFIED = "Sun, 20 Dec 2026 00:02:00 GMT";

/**
 * Creates a fake fetch that serves the XML fixture and records every request.
 * handler(call, index) may return a Response to override the default 200 reply.
 */
export function mockFetch(handler) {
  const calls = [];
  const xml = fixture("consolidated_sample.xml");
  const fetchImpl = async (input, init = {}) => {
    const call = { url: String(input), method: (init.method ?? "GET").toUpperCase(), headers: init.headers ?? {} };
    calls.push(call);
    if (handler) {
      const custom = await handler(call, calls.length - 1);
      if (custom) return custom;
    }
    return xmlResponse(xml);
  };
  return { calls, fetch: fetchImpl };
}

export function xmlResponse(xml, { etag = ETAG, lastModified = LAST_MODIFIED } = {}) {
  const headers = { "content-type": "application/xml" };
  if (etag) headers.etag = etag;
  if (lastModified) headers["last-modified"] = lastModified;
  return new Response(xml, { status: 200, headers });
}
