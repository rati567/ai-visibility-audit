# How to fix each check

Fix recipes for the Oncited AI-visibility audit, keyed by check id. Ask the
user before changing anything. Never invent business facts: ask, or leave a
clearly marked placeholder.

## Access

**access.search-bots**: Allow the crawlers that power AI answers. Training
crawlers are the owner's choice; search crawlers are not optional if they want
to appear in answers.

```txt
# AI search and answer crawlers: allow
User-agent: OAI-SearchBot
User-agent: ChatGPT-User
User-agent: Claude-SearchBot
User-agent: Claude-User
User-agent: PerplexityBot
User-agent: Perplexity-User
Allow: /

# AI training crawlers: the owner's choice (Disallow: / to opt out)
User-agent: GPTBot
User-agent: ClaudeBot
User-agent: Google-Extended
User-agent: Applebot-Extended
User-agent: CCBot
Allow: /

Sitemap: https://example.com/sitemap.xml
```

A group for a specific bot replaces the `*` group for that bot, so repeat any
`Disallow` lines (admin, cart, search pages) inside the AI groups too.

**access.firewall**: The CDN or WAF blocks AI crawlers. On Cloudflare:
Security → Bots → turn off "Block AI bots" (or set it to block only on ad
pages); AI Crawl Control → set the search crawlers to Allow; check custom WAF
rules for user-agent blocks; Bot Fight Mode can also challenge crawlers. On
other hosts, look for bot-protection or rate-limit rules matching these user
agents.

**access.meta-robots**: Remove `noindex` from pages that should appear. Remove
`nosnippet` and raise or drop `max-snippet` so answers can quote the page.

**access.content-signals** (optional, Cloudflare's standard): add to the `*`
group of robots.txt, for example
`Content-Signal: search=yes, ai-input=yes, ai-train=no`.

**access.robots-txt**: Serve a plain-text `/robots.txt` with status 200
(5xx makes crawlers stay away completely).

## Readability

**read.server-rendered**: AI crawlers don't run JavaScript. Render the main
content on the server: static generation or SSR (Next.js server components,
`getStaticProps`, Nuxt SSR, Astro, prerendering). For client-only React apps,
prerender the key pages. Check by viewing the page source (not the inspector).

**read.sitemap**: Generate `/sitemap.xml` from the routes with real
`<lastmod>` dates (the content's last edit, not the build time), and add
`Sitemap: https://…/sitemap.xml` to robots.txt.

**read.page-weight**: Move large inline JSON, SVG sprites and tracking blobs
out of the HTML; keep the main content near the top of the document.

**read.headings**: One `<h1>` that says what the page is; `h2`/`h3` in order.

**read.title-meta**: Title ≤70 characters naming what you offer; meta
description of 50–170 characters that answers "what is this".

**read.canonical**: `<link rel="canonical" href="https://your-domain/path">`
on every page, pointing at itself.

**read.lang**: `<html lang="en">` (the page's real language).

**read.image-alt**: Describe meaningful images in `alt`; use `alt=""` for
decorative ones.

## Understanding

**understand.org-schema / understand.same-as / understand.schema-valid**:
Add one JSON-LD block to the homepage:

```html
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "Organization",
  "name": "Example Co",
  "url": "https://example.com",
  "logo": "https://example.com/logo.png",
  "description": "One plain sentence: what you sell, to whom, where.",
  "sameAs": [
    "https://www.linkedin.com/company/…",
    "https://www.wikidata.org/wiki/Q…",
    "https://www.crunchbase.com/organization/…"
  ]
}
</script>
```

Use a more specific type when it fits (`LocalBusiness`, `AutoRental`,
`SoftwareApplication` for products). Local businesses add `address`,
`telephone`, `openingHours`, `areaServed`.

**understand.about-contact**: Link About and Contact pages from the header or
footer; say who runs the business.

**understand.clear-identity**: Rewrite the H1 or first paragraph to state the
category, the offer, the audience and (if local) the place. Make the title,
meta description and schema `description` say the same thing.

**understand.facts-in-text**: Put prices or plans, locations, hours and specs
in real text, not only inside images or behind tabs that load with JavaScript.

## Text readability

**text.depth**: Give the page enough real text to quote: what it is, who it's
for, how it works, what it costs, common questions. Around 500 words is a
sensible floor for a page you want cited.

**text.sentences**: Split long sentences. One idea per sentence, average under
20 words, and almost none over 30.

**text.grade**: Swap long or abstract words for the ones a buyer would use.
Aim for about grade 10 or lower (Flesch-Kincaid) in English, or LIX 45 or
lower in other languages.

**text.paragraphs**: Keep paragraphs to 40–80 words that make one point each.
Turn label-and-fragment layouts into at least a few full paragraphs.

**text.plain-language**: Replace buzzwords and slogans with what the thing
does. Explain any insider term the first time it appears.

## Quotability

**quote.direct-answer**: Open with a 40–60 word paragraph answering "what is
this and who is it for", before any slogan.

**quote.self-contained**: Make each section stand alone: repeat the subject
("Example Co's airport delivery…") instead of "it" or "this"; replace "click
here" with descriptive link text.

**quote.evidence**: Add specifics: numbers, named customers, outcomes, dated
reviews, original data. AI engines quote concrete claims.

**quote.question-headings**: Phrase some headings as the questions buyers
ask, and answer each one in the 2–4 sentences right below it.

**quote.structured-content**: Present comparisons, plans and specs as tables
or lists.

**quote.author**: Name the author or expert behind the content, with a short
bio and a link to their profile; add `author` to Article schema.

**quote.freshness**: Show "Updated <date>" on the page and set `dateModified`
in schema; keep sitemap `<lastmod>` accurate.

**quote.outbound-links**: Link to credible sources for claims and data.

## Content formats

These are the page types AI answers quote most. Never invent facts or reviews
to fill them: ask the user for the real details.

**formats.listicles**: Publish "best X for Y" pages for the buyer questions
in the report. Rank real options (yours among them) with a one-line reason
each, in a list or table.

**formats.comparisons**: Publish "X vs Y" and "alternatives to X" pages with
a comparison table: price, who it suits, key differences.

**formats.how-tos**: Publish guides for the problems the product solves, as
numbered steps under a "How to …" heading.

**formats.faq**: Add an FAQ with the real questions buyers ask, 2–4 sentence
answers, and `FAQPage` JSON-LD that matches the visible text exactly.

**formats.blog**: Give articles a home (`/blog` or `/guides`), list them in
the sitemap, and add to it regularly.

**formats.buyer-questions**: For each buyer prompt with no matching page,
write one page that answers it directly in the first paragraph.

## Markdown and agent readiness

**agents.markdown**: Answer `Accept: text/markdown` requests with a Markdown
version of the page (content negotiation; send `Vary: Accept`). On Cloudflare,
turn on "Markdown for Agents" and it converts HTML at the edge. In Next.js or
another framework, a middleware can route requests whose `Accept` header
includes `text/markdown` to a handler that renders the page's content as
Markdown.

**agents.markdown-pages**: Serve `/page.md` next to `/page` (and `/index.md`
for the homepage), and add
`<link rel="alternate" type="text/markdown" href="/page.md">` to the HTML so
agents can find it.

**agents.llms-txt**: Add `/llms.txt`: a Markdown file with the site name as H1,
a one-paragraph summary in a blockquote, then sections of links with one-line
descriptions. Generate it from the sitemap's most important pages. No major
engine has confirmed it reads llms.txt, so treat it as cheap insurance.

```md
# Example Co

> Example Co rents cars at Kutaisi and Tbilisi airports with free delivery.

## Main pages
- [Pricing](https://example.com/pricing): daily and weekly rates
- [Locations](https://example.com/locations): pickup points and hours
```

**agents.controls**: Use real `<button>` and `<a>` elements instead of
clickable `<div>`s; give every form field a `<label>` or `aria-label`.

**agents.captcha**: Keep CAPTCHAs off content pages; use them only on forms
that need them, and prefer invisible or risk-based checks.

**agents.discovery** (optional, early standards): Publish an A2A agent card at
`/.well-known/agent-card.json`, an MCP server card, or an OpenAPI description
if the site offers an API or agent actions.
