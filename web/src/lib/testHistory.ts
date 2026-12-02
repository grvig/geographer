import { z } from "zod";

// Past test totals, kept in this browser only: there are no accounts.
const KEY = "geographer.test-history.v1";
const KEEP = 20;

// Entries saved before rounds were recorded have only a total; they still load.
const history = z.array(
  z.object({
    at: z.string(),
    total: z.number(),
    rounds: z
      .array(z.object({ country: z.string(), points: z.number() }))
      .default([]),
    // The day (UTC) of a daily test, so it is played once a day.
    daily: z.string().optional(),
  }),
);

export type PastTest = z.infer<typeof history>[number];
export type FinishedTest = Omit<PastTest, "at">;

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
export function saveTest(test: FinishedTest, now = new Date()): PastTest[] {
  const entry = { ...test, at: now.toISOString() };
  const updated = [...loadHistory(), entry].slice(-KEEP);
  try {
    localStorage.setItem(KEY, JSON.stringify(updated));
  } catch {
    // The history is a nicety; a test still works without it.
  }
  return updated;
}

export type CountryAverage = {
  country: string;
  rounds: number;
  average: number;
};

// Average points per country over every recorded round, weakest first: where
// practice would help most.
export function countryAverages(tests: PastTest[]): CountryAverage[] {
  const totals = new Map<string, { rounds: number; points: number }>();
  for (const round of tests.flatMap((test) => test.rounds)) {
    const sum = totals.get(round.country) ?? { rounds: 0, points: 0 };
    totals.set(round.country, {
      rounds: sum.rounds + 1,
      points: sum.points + round.points,
    });
  }
  return [...totals.entries()]
    .map(([country, sum]) => ({
      country,
      rounds: sum.rounds,
      average: Math.round(sum.points / sum.rounds),
    }))
    .sort((a, b) => a.average - b.average);
}

// Today's daily test, if this browser has played it already.
export function playedDaily(day: string): PastTest | undefined {
  return loadHistory().find((test) => test.daily === day);
}
