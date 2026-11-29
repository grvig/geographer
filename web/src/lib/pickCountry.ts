import type { CountryList } from "../data/indexSchema";

type Country = CountryList["countries"][number];

// A country at random, more likely the more of it has been analysed, so every
// analysed place is about as likely as any other.
export function pickCountry(countries: Country[], random = Math.random) {
  const analysed = countries.filter((country) => country.analysed_count > 0);
  const total = analysed.reduce(
    (sum, country) => sum + country.analysed_count,
    0,
  );
  let roll = random() * total;
  for (const country of analysed) {
    roll -= country.analysed_count;
    if (roll < 0) {
      return country.code;
    }
  }
  return analysed.at(-1)?.code ?? null;
}
