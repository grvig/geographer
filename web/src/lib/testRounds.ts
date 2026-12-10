import type { CountryIndex } from "../data/indexSchema";
import type { Sightings } from "../data/loadSightings";

export type Round = { country: string; imageId: string };

export const ROUNDS = 5;

// Each round picks a country first, so every country is as likely as any other
// however many photos it has, then a photo in it. No photo comes up twice.
export function pickRounds(
  indexes: CountryIndex[],
  random = Math.random,
  count = ROUNDS,
): Round[] {
  const pools = indexes
    .map((index) => ({
      country: index.country,
      ids: [...new Set([...index.images, ...index.analysed])],
    }))
    .filter((pool) => pool.ids.length > 0);
  const rounds: Round[] = [];
  const used = new Set<string>();
  // A bounded number of draws, so a tiny pool can't loop forever.
  for (let draw = 0; draw < count * 20 && rounds.length < count; draw++) {
    const pool = pools[Math.floor(random() * pools.length)];
    if (!pool) {
      break;
    }
    const imageId = pool.ids[Math.floor(random() * pool.ids.length)]!;
    if (!used.has(imageId)) {
      used.add(imageId);
      rounds.push({ country: pool.country, imageId });
    }
  }
  return rounds;
}

// Only analysed photos where a clue was found, so every round has one to reveal.
// An analysed photo can show nothing but unknown objects.
export function analysedOnly(indexes: CountryIndex[]): CountryIndex[] {
  return indexes
    .filter((index) => index.with_clues.length > 0)
    .map((index) => ({ ...index, images: [], analysed: index.with_clues }));
}

// Practising one clue: rounds drawn from the photos where it was found.
export function clueRounds(
  sightings: Sightings,
  clueId: string,
  random = Math.random,
  count = ROUNDS,
): Round[] {
  const spots = [...(sightings[clueId]?.examples ?? [])];
  // Fisher-Yates shuffle, so each practice run visits the spots in a new order.
  for (let i = spots.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [spots[i], spots[j]] = [spots[j]!, spots[i]!];
  }
  return spots
    .slice(0, count)
    .map((spot) => ({ country: spot.country, imageId: spot.image }));
}
