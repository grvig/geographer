import { z } from "zod";
import { dataRoot, fetchJson } from "./loadIndex";

// Written by the pipeline's export: where each clue was found.
export const SIGHTINGS_SCHEMA_VERSION = 1;

const sightingsSchema = z.object({
  schema_version: z.literal(SIGHTINGS_SCHEMA_VERSION),
  clues: z.record(
    z.string(),
    z.object({
      count: z.number().int().nonnegative(),
      examples: z.array(
        z.object({
          country: z.string().regex(/^[A-Z]{2}$/),
          image: z.string(),
        }),
      ),
    }),
  ),
});

export type Sightings = z.infer<typeof sightingsSchema>["clues"];

let cached: Promise<Sightings> | null = null;

// Sightings only add links, so a missing or broken file just means none.
export function loadSightings(): Promise<Sightings> {
  if (!cached) {
    cached = fetchJson(`${dataRoot}/sightings.json`, sightingsSchema)
      .then((file) => file.clues)
      .catch(() => ({}));
  }
  return cached;
}

export function clearSightingsCache() {
  cached = null;
}
