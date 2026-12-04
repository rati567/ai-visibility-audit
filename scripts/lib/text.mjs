// Text-readability and content-format helpers for the Oncited audit skill.
// Pure functions, zero dependencies. Readability is measured on the page's
// running prose (real paragraphs and list items), not on nav labels, buttons
// or headings. Content formats are recognised from URL slugs only: the audit never fetches the pages themselves.

import { decodeEntities, dropElements, stripComments } from "./html.mjs";

const words = (s) => s.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || [];

/** Running prose in the page body: { paragraphs: string[], blocks: string[] }. */
export function proseBlocks(html) {
  const main = dropElements(stripComments(html), ["script", "style", "noscript", "svg", "template", "nav", "footer", "header", "form", "button"]);
  const clean = (s) => decodeEntities(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
  const grab = (tag) => [...main.matchAll(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, "gi"))].map((m) => clean(m[1]));
  const paragraphs = grab("p").filter((t) => words(t).length >= 8);
  const items = grab("li").filter((t) => words(t).length >= 8);
  return { paragraphs, blocks: [...paragraphs, ...items] };
}

/** Sentences (3+ words) from prose blocks. */
export function sentences(blocks) {
  return blocks
    .flatMap((b) => b.split(/(?<=[.!?…。！？])\s+/u))
    .map((s) => s.trim())
    .filter((s) => words(s).length >= 3);
}

function syllables(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (w.length <= 3) return 1;
  const n = (w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "").match(/[aeiouy]{1,2}/g) || []).length;
  return Math.max(1, n);
}

/**
 * Readability numbers for a list of prose blocks.
 * grade: Flesch-Kincaid grade (English only). lix: language-independent
 * (sentence length + share of words longer than 6 letters).
 */
export function readability(blocks) {
  const sents = sentences(blocks);
  const counts = sents.map((s) => words(s).length);
  const all = sents.flatMap(words);
  const total = all.length;
  if (!sents.length || !total) return { sentences: 0, words: 0, avgSentence: 0, longPct: 0, grade: 0, lix: 0, latin: 1 };
  const avgSentence = total / sents.length;
  const longPct = (100 * counts.filter((n) => n > 30).length) / sents.length;
  const syl = all.reduce((n, w) => n + syllables(w), 0);
  const grade = 0.39 * avgSentence + 11.8 * (syl / total) - 15.59;
  const lix = avgSentence + (100 * all.filter((w) => w.length > 6).length) / total;
  const latin = all.filter((w) => /^[\p{Script=Latin}\p{N}'’-]+$/u.test(w)).length / total;
  const round1 = (n) => Math.round(n * 10) / 10;
  return { sentences: sents.length, words: total, avgSentence: round1(avgSentence), longPct: Math.round(longPct), grade: round1(Math.max(0, grade)), lix: Math.round(lix), latin };
}

const FORMAT_PATTERNS = {
  listicles: /\b(best|mejor|mejores|meilleur|meilleurs|meilleures|beste|besten|migliori|melhores|top \d+|\d+ (best|top|mejores)|roundup)\b/,
  comparisons: /\b(vs|versus|compare|compared|comparison|comparisons|comparativa|comparar|alternative|alternatives|alternativa|alternativas|vergleich)\b/,
  howtos: /\b(how to|how do|how does|how much|guide|guides|tutorial|tutorials|step by step|what is|what are|explained|checklist|como|cómo|guia|guía|que es|qué es|paso a paso)\b/,
  faqs: /\b(faq|faqs|frequently asked|preguntas frecuentes|help center|questions)\b/,
};
const HUB = /^(blog|blogs|articles?|guides?|resources?|learn|news|insights|posts?|academy|library|journal|magazine|stories|noticias|recursos|articulos)$/;
const LOCALE = /^[a-z]{2}(-[a-z]{2})?$/i;

/**
 * Sort a site's known URLs into the content formats AI answers cite.
 * @param {{ url: string, text?: string }[]} pool   sitemap URLs + homepage links
 * @returns {{ total: number, posts: string[], listicles: string[], comparisons: string[], howtos: string[], faqs: string[], pages: {path:string,text:string}[] }}
 */
export function classifyPages(pool, domain) {
  const seen = new Map();
  for (const { url, text = "" } of pool) {
    let u;
    try {
      u = new URL(url);
    } catch {
      continue;
    }
    if (u.hostname.replace(/^www\./, "") !== domain) continue;
    if (/\.(png|jpe?g|gif|svg|webp|pdf|xml|css|js|ico|zip|mp4)$/i.test(u.pathname)) continue;
    const segs = u.pathname.split("/").filter(Boolean);
    if (segs[0] && LOCALE.test(segs[0])) segs.shift();
    if (!segs.length) continue;
    const key = segs.join("/").toLowerCase();
    const prev = seen.get(key);
    if (prev) {
      if (!prev.text && text) prev.text = text;
      continue;
    }
    seen.set(key, { path: `/${segs.join("/")}`, segs, text });
    if (seen.size >= 3000) break;
  }
  const out = { total: seen.size, posts: [], listicles: [], comparisons: [], howtos: [], faqs: [], pages: [] };
  for (const page of seen.values()) {
    let slug = page.segs.join(" ");
    try {
      slug = decodeURIComponent(slug);
    } catch {}
    // Slug only: link text ("Best X lists, with you on them") is too noisy.
    const hay = slug.replace(/[-_+.]/g, " ").toLowerCase();
    if (page.segs.length >= 2 && page.segs.slice(0, -1).some((s) => HUB.test(s.toLowerCase()))) out.posts.push(page.path);
    for (const [kind, re] of Object.entries(FORMAT_PATTERNS)) if (re.test(hay)) out[kind].push(page.path);
    out.pages.push({ path: page.path, text: page.text });
  }
  return out;
}
