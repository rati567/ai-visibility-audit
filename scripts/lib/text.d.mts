// Type declarations for text.mjs, so the vitest suite in
// src/lib/free-report/report.test.ts can import the skill's helpers.

export declare function proseBlocks(html: string): { paragraphs: string[]; blocks: string[] };
export declare function sentences(blocks: string[]): string[];
export declare function readability(blocks: string[]): {
  sentences: number;
  words: number;
  avgSentence: number;
  longPct: number;
  grade: number;
  lix: number;
  latin: number;
};
export declare function classifyPages(
  pool: { url: string; text?: string }[],
  domain: string,
): {
  total: number;
  posts: string[];
  listicles: string[];
  comparisons: string[];
  howtos: string[];
  faqs: string[];
  pages: { path: string; text: string }[];
};
