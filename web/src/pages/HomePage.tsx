import CountryPicker from "../components/CountryPicker";
import { useTitle } from "../lib/useTitle";

export default function HomePage() {
  useTitle();
  return (
    <section className="mx-auto w-full max-w-3xl px-6 py-12">
      <h1 className="text-4xl font-semibold">Geographer</h1>
      <p className="mt-3 max-w-prose text-lg">
        Walk around real street-level photos and learn the things that give a
        place away: bollards, kilometre markers, utility poles, the backs of
        road signs.
      </p>
      <p className="mt-2 max-w-prose text-muted">
        Pick a country. Objects that are known clues are outlined; hover one to
        see what it is and where it points.
      </p>
      <h2 className="mt-10 border-b border-line pb-2 text-xl font-semibold">
        Countries
      </h2>
      <CountryPicker />
    </section>
  );
}
