import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useState,
} from "react";
import { Link } from "react-router";
import MapCredit from "../components/MapCredit";
import MapillaryCredit from "../components/MapillaryCredit";
import RoundReveal from "../components/RoundReveal";
import TestSummary from "../components/TestSummary";
import type { CountryIndex } from "../data/indexSchema";
import type { Detection } from "../data/shardSchema";
import { loadAllIndexes } from "../data/loadIndex";
import {
  distanceKm,
  formatDistance,
  roundPoints,
  type Point,
} from "../lib/scoring";
import { saveTest, type PastTest } from "../lib/testHistory";
import { pickRounds, type Round } from "../lib/testRounds";
import { useTitle } from "../lib/useTitle";
import MapillaryViewer, { type ViewerImage } from "../viewer/MapillaryViewer";
import { useAnalysis } from "../viewer/useAnalysis";

const PANEL = "rounded-md border border-line bg-paper/95 px-3 py-1.5 text-sm";

export type RoundResult = {
  answer: Point;
  guess: Point;
  km: number;
  points: number;
};

function ignoreBearing() {}

const NO_DETECTIONS: Detection[] = [];

// MapLibre is large, so the map loads after the street view.
const TestMap = lazy(() => import("../components/TestMap"));

// Five rounds: you're dropped somewhere with no outlines and no map of where
// you are, and guess on a world map. Exploring stays the place to learn.
export default function TestPage() {
  useTitle("Test");
  const [indexes, setIndexes] = useState<CountryIndex[]>([]);
  const [rounds, setRounds] = useState<Round[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [round, setRound] = useState(0);
  // Where this round's photo was taken: the first position the viewer reports,
  // so walking away from it doesn't move the answer.
  const [answer, setAnswer] = useState<Point | null>(null);
  const [current, setCurrent] = useState<ViewerImage | null>(null);
  const [pin, setPin] = useState<Point | null>(null);
  const [results, setResults] = useState<RoundResult[]>([]);
  const [history, setHistory] = useState<PastTest[]>([]);
  const guessed = results.length > round;
  const total = results.reduce((sum, result) => sum + result.points, 0);
  const playing = rounds?.[round];

  // Outlines stay hidden until the guess, then show what the photo gave away.
  let revealed: ViewerImage | null = null;
  if (guessed) {
    revealed = current;
  }
  const analysis = useAnalysis(playing?.country ?? "", revealed);
  const detections = analysis?.image?.detections ?? NO_DETECTIONS;
  const categoryColours = useMemo(() => {
    const colours = new Map<string, string>();
    for (const category of analysis?.library?.categories.values() ?? []) {
      colours.set(category.id, category.overlay_colour);
    }
    return colours;
  }, [analysis]);

  // Once guessed, the pin stays put and the real spot appears beside it.
  let pinHandler: ((point: Point) => void) | undefined = setPin;
  let shownAnswer: Point | null = null;
  let mapSize =
    "h-52 w-72 focus-within:h-[28rem] focus-within:w-[40rem] hover:h-[28rem] hover:w-[40rem]";
  if (guessed) {
    pinHandler = undefined;
    shownAnswer = results[round]!.answer;
    mapSize = "h-[28rem] w-[40rem] max-w-[calc(100%-1.5rem)]";
  }

  let guessLabel = "Click the map to guess";
  if (pin) {
    guessLabel = "Guess";
  }

  function playAgain() {
    setRounds(pickRounds(indexes));
    setResults([]);
    setRound(0);
    setAnswer(null);
    setCurrent(null);
    setPin(null);
  }

  function nextRound() {
    // The last round's "See your score" ends the test, which goes in the history.
    if (rounds && round === rounds.length - 1) {
      setHistory(saveTest(total));
    }
    setRound(round + 1);
    setAnswer(null);
    setCurrent(null);
    setPin(null);
  }

  let nextLabel = "Next round";
  if (rounds && round === rounds.length - 1) {
    nextLabel = "See your score";
  }

  function guess() {
    if (!pin || !answer || guessed) {
      return;
    }
    const km = distanceKm(answer, pin);
    setResults([
      ...results,
      { answer, guess: pin, km, points: roundPoints(km) },
    ]);
  }

  useEffect(() => {
    loadAllIndexes()
      .then((loaded) => {
        setIndexes(loaded);
        setRounds(pickRounds(loaded));
      })
      .catch(() => setFailed(true));
  }, []);

  // Space guesses and Enter moves on. A focused button or link already acts on
  // those keys itself, so they're left alone there.
  const handleKey = useEffectEvent((event: KeyboardEvent) => {
    const target = event.target;
    if (
      target instanceof HTMLButtonElement ||
      target instanceof HTMLAnchorElement
    ) {
      return;
    }
    if (event.key === " " && !guessed) {
      event.preventDefault();
      guess();
    }
    if (event.key === "Enter" && guessed) {
      nextRound();
    }
  });

  useEffect(() => {
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("keydown", handleKey);
    };
  }, []);

  const handleImageChange = useCallback((image: ViewerImage) => {
    setCurrent(image);
    setAnswer((answer) => answer ?? { lat: image.lat, lon: image.lon });
  }, []);

  if (failed) {
    return (
      <p role="alert" className="m-auto p-6">
        The test didn't load. Check your connection and reload.
      </p>
    );
  }
  if (!rounds) {
    return (
      <p role="status" className="m-auto p-6 text-muted">
        Picking five places…
      </p>
    );
  }
  if (rounds.length > 0 && round >= rounds.length) {
    return (
      <div className="h-full overflow-y-auto bg-paper">
        <TestSummary
          rounds={rounds}
          results={results}
          history={history}
          onPlayAgain={playAgain}
        />
      </div>
    );
  }
  if (!playing) {
    return (
      <p role="alert" className="m-auto p-6">
        There are no places to test on yet.
      </p>
    );
  }
  return (
    <div className="relative h-full w-full overflow-hidden bg-black">
      <div className="absolute inset-0">
        <MapillaryViewer
          imageId={playing.imageId}
          detections={detections}
          categoryColours={categoryColours}
          onImageChange={handleImageChange}
          onBearingChange={ignoreBearing}
        />
      </div>
      <div className="absolute top-3 left-3 z-20 flex items-center gap-2">
        <Link to="/" className={`${PANEL} hover:border-accent`}>
          Quit
        </Link>
        <p className={PANEL}>
          Round {round + 1} of {rounds.length} · {total.toLocaleString("en")}{" "}
          points
        </p>
      </div>
      {current && (
        <div className="absolute bottom-2 left-3 z-10 flex flex-wrap gap-x-3 rounded-sm bg-paper/85 px-2 py-1 text-xs">
          <MapillaryCredit
            imageId={current.id}
            creator={current.creator}
            linked={guessed}
          />
          <MapCredit />
        </div>
      )}
      {guessed && current && (
        <div className="absolute top-3 right-3 z-20 w-72">
          <RoundReveal
            analysis={analysis}
            country={playing.country}
            imageId={current.id}
          />
        </div>
      )}
      {/* Small in the corner; grows while the pointer or focus is on it. */}
      <div
        className={`absolute right-3 bottom-8 z-10 flex flex-col overflow-hidden rounded-md border border-line bg-paper shadow-lg shadow-black/40 transition-[width,height] duration-200 ${mapSize}`}
      >
        <div className="min-h-0 flex-1">
          <Suspense fallback={<div className="h-full bg-surface" />}>
            <TestMap pin={pin} onPin={pinHandler} answer={shownAnswer} />
          </Suspense>
        </div>
        {!guessed && (
          <button
            type="button"
            disabled={!pin || !answer}
            onClick={guess}
            className="bg-accent py-2 font-semibold text-paper disabled:bg-surface disabled:text-muted"
          >
            {guessLabel}
            {pin && (
              <kbd aria-hidden="true" className="ml-2 font-normal opacity-70">
                Space
              </kbd>
            )}
          </button>
        )}
        {guessed && (
          <div role="status" className="px-3 py-2 text-center">
            <p className="font-display text-xl">
              {results[round]!.points.toLocaleString("en")} points
            </p>
            <p className="text-sm text-muted">
              Your guess (green) was {formatDistance(results[round]!.km)} from
              the spot (white).
            </p>
            <button
              type="button"
              onClick={nextRound}
              className="mt-2 w-full rounded-sm bg-accent py-2 font-semibold text-paper"
            >
              {nextLabel}
              <kbd aria-hidden="true" className="ml-2 font-normal opacity-70">
                Enter
              </kbd>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
