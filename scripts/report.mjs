#!/usr/bin/env node
// Oncited AI-visibility audit — step 2 of 2: merge, score, link.
//
//   node report.mjs <audit.json> <judgments.json>
//
// Merges the agent's judgments into the automatic results, computes the
// score (same formula as the web report), prints a terminal summary and the
// report link. The whole report travels in the link's #fragment, which
// browsers never send to a server: Oncited stores nothing.
//
// judgments.json shape:
//   { "checks": { "<judged id>": { "s": "pass|warn|fail", "d": "one sentence of evidence" } },
//     "prompts": ["exactly 3 questions a buyer would ask an AI assistant"] }

import { spawn } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { encodePayload, scoreReport } from "./lib/scoring.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const catalog = JSON.parse(readFileSync(join(HERE, "..", "catalog.json"), "utf8"));
const BASE = process.env.ONCITED_REPORT_BASE || "https://www.oncited.com/en/free-report";

const [auditPath, judgmentsPath] = process.argv.slice(2);
if (!auditPath || !judgmentsPath) {
  console.error("Usage: node report.mjs <audit.json> <judgments.json>");
  process.exit(2);
}

const audit = JSON.parse(readFileSync(auditPath, "utf8"));
let judgments;
try {
  judgments = JSON.parse(readFileSync(judgmentsPath, "utf8"));
} catch (err) {
  console.error(`judgments.json is not valid JSON: ${err.message}`);
  process.exit(1);
}

const clip = (s, n) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const problems = [];
const judgedIds = new Set(catalog.checks.filter((c) => c.kind === "judged").map((c) => c.id));

const judged = [];
for (const id of judgedIds) {
  const j = judgments?.checks?.[id];
  if (audit.blocked) {
    judged.push({ id, s: "info", d: "Not checked: the site blocked the request for this page." });
    continue;
  }
  if (!j || !["pass", "warn", "fail"].includes(j.s) || typeof j.d !== "string" || !j.d.trim()) {
    problems.push(`checks["${id}"] needs { "s": "pass|warn|fail", "d": "evidence" }`);
    continue;
  }
  judged.push({ id, s: j.s, d: clip(j.d.trim().replace(/\s+/g, " "), 220) });
}
for (const id of audit.blocked ? [] : Object.keys(judgments?.checks ?? {})) {
  if (!judgedIds.has(id)) problems.push(`"${id}" is not a judged check; only ${[...judgedIds].join(", ")}`);
}
const prompts = Array.isArray(judgments?.prompts)
  ? judgments.prompts.filter((p) => typeof p === "string" && p.trim()).map((p) => clip(p.trim(), 160))
  : [];
if ((prompts.length !== 3 && !audit.blocked) || prompts.length > 3) problems.push(`"prompts" needs exactly 3 questions (got ${prompts.length})`);

if (problems.length) {
  console.error(`Fix judgments.json and run again:\n- ${problems.join("\n- ")}`);
  process.exit(1);
}

const checks = [...audit.checks, ...judged];
const score = scoreReport(catalog, checks);
const payload = {
  v: audit.v,
  url: audit.url,
  domain: audit.domain,
  at: audit.at,
  name: audit.name,
  checks,
  bots: audit.bots,
  m: audit.m ?? {},
  prompts,
};
const link = `${BASE}#r=${encodePayload(payload)}`;
writeFileSync(join(dirname(auditPath), "report.json"), JSON.stringify({ ...payload, score }, null, 2));

// ── terminal summary ──────────────────────────────────────────────────────
const weight = Object.fromEntries(catalog.checks.map((c) => [c.id, c.weight]));
const pillarOf = Object.fromEntries(catalog.checks.map((c) => [c.id, c.pillar]));
const pillarWeight = Object.fromEntries(catalog.pillars.map((p) => [p.id, p.weight]));
const fixes = checks
  .filter((c) => c.s === "fail" || c.s === "warn")
  .sort(
    (a, b) =>
      (b.s === "fail") - (a.s === "fail") ||
      weight[b.id] * pillarWeight[pillarOf[b.id]] - weight[a.id] * pillarWeight[pillarOf[a.id]],
  );
const LABEL = {
  access: "Crawler access",
  rendering: "Rendering",
  agents: "Markdown + agents",
  entity: "Entity clarity",
  writing: "Text readability",
  quotability: "Quotability",
  formats: "Content formats",
};

// Open the report in the user's browser, so nobody has to copy a long link.
// Best effort: no display (SSH, CI) or no opener just means it isn't opened.
// Skip with --no-open.
function openInBrowser(url) {
  if (process.argv.includes("--no-open")) return false;
  const [cmd, args] =
    process.platform === "darwin" ? ["open", [url]] : process.platform === "win32" ? ["cmd", ["/c", "start", "", url]] : ["xdg-open", [url]];
  try {
    const child = spawn(cmd, args, { detached: true, stdio: "ignore" });
    child.on("error", () => {});
    child.unref();
    return true;
  } catch {
    return false;
  }
}
const opened = openInBrowser(link);

console.log(
  [
    `AI readiness for ${audit.domain}: ${score.overall}/100`,
    "",
    ...catalog.pillars.map((p) => `  ${LABEL[p.id].padEnd(18)} ${score.pillars[p.id] ?? "n/a"}`),
    "",
    `${fixes.length} things to fix. Top ${Math.min(5, fixes.length)}:`,
    ...fixes.slice(0, 5).map((f) => `  [${f.s}] ${f.id}: ${f.d}`),
    "",
    `REPORT_URL=${link}`,
    `REPORT_JSON=${join(dirname(auditPath), "report.json")}`,
    `OPENED=${opened ? "yes" : "no"}`,
  ].join("\n"),
);
