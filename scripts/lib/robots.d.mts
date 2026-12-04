// Type declarations for robots.mjs, used by the TypeScript tests in
// src/lib/free-report/report.test.ts.

export interface ParsedRobots {
  groups: { agents: string[]; rules: { allow: boolean; path: string }[] }[];
  sitemaps: string[];
  contentSignals: { agents: string[]; value: string }[];
}
export declare function parseRobots(text: string): ParsedRobots;
export declare function isAllowed(
  parsed: ParsedRobots,
  token: string,
  path?: string,
): { allowed: boolean; rule: { allow: boolean; path: string } | null; specific: boolean };
