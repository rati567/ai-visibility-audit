// robots.txt parser for the Oncited audit skill (RFC 9309 semantics):
// groups of User-agent lines, most-specific group wins (exact product token,
// case-insensitive; falls back to `*`), longest matching rule wins, and an
// Allow beats a Disallow of equal length. Also collects Sitemap: lines and
// Cloudflare's Content-Signal: lines.

/** @param {string} text */
export function parseRobots(text) {
  const groups = [];
  const sitemaps = [];
  const contentSignals = [];
  let current = null;
  let lastWasAgent = false;

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();

    if (key === "user-agent") {
      if (!lastWasAgent || !current) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (key === "sitemap") {
      sitemaps.push(value);
    } else if (key === "content-signal") {
      contentSignals.push({ agents: current ? [...current.agents] : ["*"], value });
    } else if ((key === "allow" || key === "disallow") && current) {
      if (value === "" && key === "disallow") continue; // empty Disallow = allow all
      current.rules.push({ allow: key === "allow", path: value });
    }
  }
  return { groups, sitemaps, contentSignals };
}

/** Rules that apply to a bot's product token. */
function rulesFor(parsed, token) {
  const t = token.toLowerCase();
  const specific = parsed.groups.filter((g) => g.agents.includes(t));
  const chosen = specific.length ? specific : parsed.groups.filter((g) => g.agents.includes("*"));
  return chosen.flatMap((g) => g.rules);
}

function ruleMatches(pattern, path) {
  const anchored = pattern.endsWith("$");
  const body = anchored ? pattern.slice(0, -1) : pattern;
  const re = new RegExp(
    "^" + body.split("*").map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*") + (anchored ? "$" : ""),
  );
  return re.test(path);
}

/**
 * Is `path` crawlable by `token`? Returns `{ allowed, rule, specific }`.
 * @param {ReturnType<typeof parseRobots>} parsed
 */
export function isAllowed(parsed, token, path = "/") {
  const rules = rulesFor(parsed, token);
  let best = null;
  for (const rule of rules) {
    if (!ruleMatches(rule.path, path)) continue;
    if (!best || rule.path.length > best.path.length || (rule.path.length === best.path.length && rule.allow)) {
      best = rule;
    }
  }
  const specific = parsed.groups.some((g) => g.agents.includes(token.toLowerCase()));
  return { allowed: best ? best.allow : true, rule: best, specific };
}
