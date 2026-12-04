// Type declarations for scoring.mjs, so the TypeScript parity test in
// src/lib/free-report/scoring.test.ts can import the skill's scorer.

export declare const STATUS_VALUE: Record<"pass" | "warn" | "fail", number>;
export declare function scoreReport(
  catalog: {
    pillars: { id: string; weight: number }[];
    checks: { id: string; pillar: string; weight: number }[];
  },
  results: { id: string; s: string }[],
): { overall: number; pillars: Record<string, number | null> };
export declare function encodePayload(payload: unknown): string;
