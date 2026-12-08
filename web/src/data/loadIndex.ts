import { z } from "zod";
import {
  countryIndexSchema,
  countryListSchema,
  type CountryIndex,
  type CountryList,
} from "./indexSchema";

export class DataError extends Error {
  name = "DataError";
  status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.status = status;
  }
}

export const dataRoot = `${import.meta.env.BASE_URL}data`;

export async function fetchJson<T>(
  url: string,
  schema: z.ZodType<T>,
): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new DataError(
      `Could not load ${url} (HTTP ${response.status})`,
      response.status,
    );
  }
  const body: unknown = await response.json();
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new DataError(
      `${url} is not in the expected format:\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}

export function loadCountryList(): Promise<CountryList> {
  return fetchJson(`${dataRoot}/index/countries.json`, countryListSchema);
}

export async function loadCountryIndex(code: string): Promise<CountryIndex> {
  // The code ends up in a URL, so only plain two-letter codes are accepted.
  if (!/^[A-Z]{2}$/.test(code)) {
    throw new DataError(`"${code}" is not a country code`);
  }
  return fetchJson(`${dataRoot}/index/${code}.json`, countryIndexSchema);
}

// How often a jump lands on a photo with a clue. Not always: there are far fewer
// of those, and the same handful of bends would keep coming back.
const CLUE_SHARE = 0.75;

export function pickRandomImage(index: CountryIndex, random = Math.random) {
  // Start where there is something to see, once the country has analysed images.
  let pool = index.images;
  if (index.analysed.length > 0) {
    pool = index.analysed;
  }
  if (index.with_clues.length > 0 && random() < CLUE_SHARE) {
    pool = index.with_clues;
  }
  const position = Math.floor(random() * pool.length);
  return pool[position] ?? pool[0]!;
}

// Every country's start points, for the test. A country whose file fails to
// load is left out rather than failing the whole test.
export async function loadAllIndexes(): Promise<CountryIndex[]> {
  const list = await loadCountryList();
  const results = await Promise.allSettled(
    list.countries.map((country) => loadCountryIndex(country.code)),
  );
  return results.flatMap((result) => {
    if (result.status === "fulfilled") {
      return [result.value];
    }
    return [];
  });
}
