// Lightweight HTML inspection for the Oncited audit skill. Regex-based on
// purpose (zero dependencies): the checks need counts and presence, not a
// faithful DOM, and they must read the RAW server HTML — exactly what an AI
// crawler that doesn't run JavaScript receives.

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'" };

export function decodeEntities(s) {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z0-9#]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
}

/** Remove whole elements (open tag … close tag) of the given names. */
export function dropElements(html, names) {
  let out = html;
  for (const name of names) {
    out = out.replace(new RegExp(`<${name}\\b[\\s\\S]*?<\\/${name}>`, "gi"), " ");
  }
  return out;
}

export function stripComments(html) {
  return html.replace(/<!--[\s\S]*?-->/g, " ");
}

/** Visible text a non-JS crawler can read (nav/footer chrome removed). */
export function visibleText(html) {
  const body = (html.match(/<body\b[^>]*>([\s\S]*)<\/body>/i) || [null, html])[1];
  const cleaned = dropElements(stripComments(body), [
    "script",
    "style",
    "noscript",
    "svg",
    "template",
    "nav",
    "footer",
    "iframe",
  ]);
  return decodeEntities(
    cleaned
      .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/section|\/article)\b[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

export function wordCount(text) {
  const m = text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu);
  return m ? m.length : 0;
}

/** Attributes of an opening tag string → lower-cased-key map. */
export function attrs(tag) {
  const out = {};
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  const inner = tag.replace(/^<\s*[a-zA-Z0-9-]+/, "").replace(/\/?>$/, "");
  let m;
  while ((m = re.exec(inner))) {
    out[m[1].toLowerCase()] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? "");
  }
  return out;
}

/** All opening tags of an element name, as attribute maps. */
export function tags(html, name) {
  return [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, "gi"))].map((m) => attrs(m[0]));
}

export function metaContent(html, key) {
  const k = key.toLowerCase();
  const hit = tags(html, "meta").find((a) => (a.name || a.property || "").toLowerCase() === k);
  return hit ? hit.content ?? "" : null;
}

/** Headings in document order: [{ level, text }]. */
export function headings(html) {
  const clean = dropElements(stripComments(html), ["script", "style", "noscript", "template"]);
  return [...clean.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => ({
    level: Number(m[1]),
    text: decodeEntities(m[2].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim(),
  }));
}

export function title(html) {
  const m = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  return m ? decodeEntities(m[1]).replace(/\s+/g, " ").trim() : "";
}

export function htmlLang(html) {
  const m = html.match(/<html\b[^>]*>/i);
  return m ? attrs(m[0]).lang || "" : "";
}

/** Parsed JSON-LD blocks: { blocks: object[], invalid: number }. */
export function jsonLd(html) {
  const blocks = [];
  let invalid = 0;
  for (const m of html.matchAll(/<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)) {
    const raw = m[1].trim();
    if (!raw) continue;
    try {
      blocks.push(JSON.parse(raw));
    } catch {
      invalid += 1;
    }
  }
  return { blocks, invalid };
}

/** Flatten JSON-LD into a list of typed nodes (walks @graph and nesting). */
export function ldNodes(blocks) {
  const out = [];
  const walk = (v) => {
    if (Array.isArray(v)) return v.forEach(walk);
    if (!v || typeof v !== "object") return;
    if (v["@type"]) out.push(v);
    for (const child of Object.values(v)) if (child && typeof child === "object") walk(child);
  };
  blocks.forEach(walk);
  return out;
}

export function ldTypes(node) {
  const t = node["@type"];
  return (Array.isArray(t) ? t : [t]).filter(Boolean).map(String);
}

/** <a href> links resolved against base: [{ href, text, rel }]. */
export function links(html, base) {
  const clean = dropElements(stripComments(html), ["script", "style", "template"]);
  const out = [];
  for (const m of clean.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const a = attrs(`<a ${m[1]}>`);
    if (!a.href) continue;
    let href;
    try {
      href = new URL(a.href, base);
    } catch {
      continue;
    }
    out.push({
      href,
      rel: (a.rel || "").toLowerCase(),
      text: decodeEntities(m[2].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim(),
    });
  }
  return out;
}
