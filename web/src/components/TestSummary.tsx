import { Link } from "react-router";
import { placeName } from "../lib/places";
import { formatDistance, MAX_POINTS } from "../lib/scoring";
import type { PastTest } from "../lib/testHistory";
import type { Round } from "../lib/testRounds";

type Props = {
  rounds: Round[];
  results: { km: number; points: number }[];
  // Past tests in this browser, this one last.
  history: PastTest[];
  // Whether this test kept to analysed photos (?places=analysed).
  onlyAnalysed: boolean;
  onPlayAgain: () => void;
};

function Progress({ history }: { history: PastTest[] }) {
  const earlier = history.slice(0, -1);
  if (earlier.length === 0) {
    return null;
  }
  const best = Math.max(...history.map((test) => test.total));
  const recent = earlier
    .slice(-5)
    .map((test) => test.total.toLocaleString("en"));
  return (
    <section className="space-y-1 text-sm">
      <h2 className="text-lg font-semibold">Your progress</h2>
      <p>Best so far: {best.toLocaleString("en")}</p>
      <p className="text-muted">Before this: {recent.join(" · ")}</p>
    </section>
  );
}

export default function TestSummary({
  rounds,
  results,
  history,
  onlyAnalysed,
  onPlayAgain,
}: Props) {
  let otherMode = (
    <Link to="/test?places=analysed" className="text-accent underline">
      Play only analysed places
    </Link>
  );
  if (onlyAnalysed) {
    otherMode = (
      <Link to="/test" className="text-accent underline">
        Play on all places
      </Link>
    );
  }
  const total = results.reduce((sum, result) => sum + result.points, 0);
  const best = rounds.length * MAX_POINTS;
  return (
    <section className="mx-auto w-full max-w-xl space-y-6 px-6 py-12">
      <h1 className="text-3xl font-semibold">
        {total.toLocaleString("en")}{" "}
        <span className="text-muted">
          of {best.toLocaleString("en")} points
        </span>
      </h1>
      <table className="w-full text-left text-sm">
        <thead className="text-muted">
          <tr className="border-b border-line">
            <th className="py-2 font-normal">Round</th>
            <th className="py-2 font-normal">Where it was</th>
            <th className="py-2 font-normal">Off by</th>
            <th className="py-2 text-right font-normal">Points</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {results.map((result, index) => (
            <tr key={rounds[index]!.imageId}>
              <td className="py-2">{index + 1}</td>
              <td className="py-2">
                {/* A new tab, so the summary stays where it is. */}
                <Link
                  to={`/explore/${rounds[index]!.country.toLowerCase()}?image=${rounds[index]!.imageId}`}
                  target="_blank"
                  className="text-accent underline"
                >
                  {placeName({ country: rounds[index]!.country })}
                </Link>
              </td>
              <td className="py-2">{formatDistance(result.km)}</td>
              <td className="py-2 text-right">
                {result.points.toLocaleString("en")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Progress history={history} />
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={onPlayAgain}
          className="rounded-sm bg-accent px-4 py-2 font-semibold text-paper"
        >
          Play again
        </button>
        {otherMode}
        <Link to="/" className="text-accent underline">
          Back to exploring
        </Link>
      </div>
    </section>
  );
}
