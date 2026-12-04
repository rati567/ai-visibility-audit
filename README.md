# Oncited AI-visibility audit

A free agent skill that checks whether ChatGPT, Claude, Perplexity, Google AI
and Copilot can reach, read, understand and quote your website, scores it
0–100, opens a shareable report, and helps fix what it finds.

Works in any agent that supports skills (Claude Code, Claude.ai, Codex,
Cursor and others).

## Install

```bash
npx skills add rati567/ai-visibility-audit
```

Or copy this folder into your agent's skills directory
(`~/.claude/skills/oncited-ai-audit` for Claude Code).

Then ask: *"Audit example.com for AI visibility."*

## What it checks

46 checks in seven topics:

- **Crawler access**: robots.txt rules for each AI crawler (search vs
  training), firewall and CDN blocks (tested with each crawler's user agent),
  meta robots and X-Robots-Tag, Cloudflare Content Signals, HTTPS.
- **Rendering**: content visible without JavaScript, sitemap with real dates,
  page weight, headings, title and description, canonical, language, alt text.
- **Markdown and agents**: Markdown for agents (`Accept: text/markdown`, `.md`
  copies), llms.txt, real buttons and labelled fields, CAPTCHAs, discovery files.
- **Entity clarity**: Organization schema, `sameAs` profiles, valid JSON-LD,
  About/Contact, a clear statement of what you sell, facts in plain text.
- **Text readability**: depth, sentence length, reading grade, paragraph
  length, plain language.
- **Quotability**: a direct answer up top, passages that stand alone, proof,
  question headings, tables and lists, author, freshness, sources.
- **Content formats**: best-of lists, comparisons, how-tos, FAQ, a blog, and
  pages for the questions buyers ask.

## Privacy

The audit runs on your machine. The report link carries the results in its
`#` fragment, which browsers never send to a server. When Oncited's optional
live check is switched on, the report page sends only the site address and
three buyer questions to Oncited, which asks ChatGPT and shows whether you
were named.

## Requirements

Node.js 18 or newer. No dependencies.
