import { z } from "zod";

// Past test totals, kept in this browser only: there are no accounts.
const KEY = "geographer.test-history.v1";
const KEEP = 20;

const history = z.array(z.object({ at: z.string(), total: z.number() }));

export type PastTest = z.infer<typeof history>[number];

export function loadHistory(): PastTest[] {
  try {
    const parsed = history.safeParse(
      JSON.parse(localStorage.getItem(KEY) ?? "[]"),
    );
    if (parsed.success) {
      return parsed.data;
    }
  } catch {
    // Storage can be blocked (private windows) or hold junk: start afresh.
  }
  return [];
}

// Adds a finished test and returns the history including it.
export function saveTest(total: number, now = new Date()): PastTest[] {
  const updated = [...loadHistory(), { at: now.toISOString(), total }].slice(
    -KEEP,
  );
  try {
    localStorage.setItem(KEY, JSON.stringify(updated));
  } catch {
    // The history is a nicety; a test still works without it.
  }
  return updated;
}
