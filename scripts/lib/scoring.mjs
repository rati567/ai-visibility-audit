// Scoring + link encoding for the Oncited audit skill. The report page
// (src/lib/free-report/scoring.ts) implements the SAME formula and a vitest
// parity test (src/lib/free-report/scoring.test.ts) imports this file to keep
// the terminal score and the web score identical. Change both or neither.

import { deflateRawSync } from "node:zlib";

/** pass = full credit, warn = half, fail = none; info is not scored. */
export const STATUS_VALUE = { pass: 1, warn: 0.5, fail: 0 };

/**
 * @param {{ pillars: {id:string,weight:number}[], checks: {id:string,pillar:string,weight:number}[] }} catalog
 * @param {{ id: string, s: string }[]} results
 */
export function scoreReport(catalog, results) {
  const status = new Map(results.map((r) => [r.id, r.s]));
  /** @type {Record<string, number|null>} */
  const pillars = {};
  let num = 0;
  let den = 0;
  for (const p of catalog.pillars) {
    let pn = 0;
    let pd = 0;
    for (const c of catalog.checks) {
      if (c.pillar !== p.id || c.weight <= 0) continue;
      const s = status.get(c.id);
      if (s === undefined || !(s in STATUS_VALUE)) continue;
      pn += c.weight * STATUS_VALUE[s];
      pd += c.weight;
    }
    pillars[p.id] = pd > 0 ? Math.round((100 * pn) / pd) : null;
    if (pd > 0) {
      num += p.weight * (pn / pd);
      den += p.weight;
    }
  }
  return { overall: den > 0 ? Math.round((100 * num) / den) : 0, pillars };
}

/** JSON → raw-deflate → base64url. The page decodes with DecompressionStream("deflate-raw"). */
export function encodePayload(payload) {
  return deflateRawSync(Buffer.from(JSON.stringify(payload), "utf8"), { level: 9 }).toString("base64url");
}
