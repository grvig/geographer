import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useState,
} from "react";
import { Link, useSearchParams } from "react-router";
import MapCredit from "../components/MapCredit";
import FloatingCard from "../components/FloatingCard";
import MapillaryCredit from "../components/MapillaryCredit";
import RoundReveal from "../components/RoundReveal";
import ShortcutHelp from "../components/ShortcutHelp";
import TestSummary from "../components/TestSummary";
import type { CountryIndex } from "../data/indexSchema";
import { loadAllIndexes } from "../data/loadIndex";
import { loadSightings, type Sightings } from "../data/loadSightings";
import {
  distanceKm,
  formatDistance,
  roundPoints,
  type Point,
} from "../lib/scoring";
import {
  playedDaily,
  saveTest,
  type FinishedTest,
  type PastTest,
} from "../lib/testHistory";
import {
  analysedOnly,
  clueRounds,
  pickRounds,
  type Round,
} from "../lib/testRounds";
import { placeName } from "../lib/places";
import { sceneOutlines } from "../lib/sceneClues";
import { seededRandom, todayUtc } from "../lib/seededRandom";
import { useTitle } from "../lib/useTitle";
import MapillaryViewer, { type ViewerImage } from "../viewer/MapillaryViewer";
import { useAnalysis } from "../viewer/useAnalysis";
import { useClueCard } from "../viewer/useClueCard";

const PANEL = "rounded-md border border-line bg-paper/95 px-3 py-1.5 text-sm";
// Phones: the map spans the bottom edge. From sm up: a box in the corner.
const MAP_OPEN = "h-[28rem] sm:w-[40rem] sm:max-w-[calc(100%-1.5rem)]";

export type RoundResult = {
  answer: Point;
  guess: Point;
  km: number;
  points: number;
};

const TEST_KEYS: [string, string][] = [
  ["Tab", "Reach the map; the arrows, + and - move it"],
  ["Enter", "Drop the pin at the map's crosshair"],
  ["Space", "Guess, once a pin is down"],
  ["Enter", "Next round, after guessing"],
  ["?", "Show or hide this list"],
];

function ignoreBearing() {}

// MapLibre is large, so the map loads after the street view.
const TestMap = lazy(() => import("../components/TestMap"));

// Five rounds: you're dropped somewhere with no outlines and no map of where
// you are, and guess on a world map. Exploring stays the place to learn.
export default function TestPage() {
  useTitle("Test");
  // ?places=analysed keeps to analysed photos, so every round shows clues.
  const [params] = useSearchParams();
  const onlyAnalysed = params.get("places") === "analysed";
  // ?clue=<id> practises one clue on the photos it was found in.
  const practiseClue = params.get("clue");
  const [sightings, setSightings] = useState<Sightings>({});
  // ?daily: today's five places, the same for everyone.
  const daily = params.has("daily");
  const today = todayUtc();
  const [indexes, setIndexes] = useState<CountryIndex[]>([]);
  const [rounds, setRounds] = useState<Round[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [round, setRound] = useState(0);
  // Where this round's photo was taken: the first position the viewer reports,
  // so walking away from it doesn't move the answer.
  const [answer, setAnswer] = useState<Point | null>(null);
  const [current, setCurrent] = useState<ViewerImage | null>(null);
  const [pin, setPin] = useState<Point | null>(null);
  // Once a pin is down the map stays big, so it doesn't shrink away while you
  // adjust it; hovering still enlarges it before that.
  const [mapOpen, setMapOpen] = useState(false);
  // After a guess, revealed outlines get the same cards as when exploring.
  const { card, setCard, viewerBoxRef, handleHover, handleSelect } =
    useClueCard();
  const [results, setResults] = useState<RoundResult[]>([]);
  const [history, setHistory] = useState<PastTest[]>([]);
  // Set when today's daily test was already played in this browser.
  const [dailyDone, setDailyDone] = useState<PastTest | null>(null);
  const guessed = results.length > round;
  const total = results.reduce((sum, result) => sum + result.points, 0);
  const playing = rounds?.[round];

  // Outlines stay hidden until the guess, then show what the photo gave away.
  let revealed: ViewerImage | null = null;
  if (guessed) {
    revealed = current;
  }
  const analysis = useAnalysis(playing?.country ?? "", revealed);
  const detections = useMemo(() => {
    const objects = analysis?.image?.detections ?? [];
    return [...objects, ...sceneOutlines(analysis)];
  }, [analysis]);
  const categoryColours = useMemo(() => {
    const colours = new Map<string, string>();
    for (const category of analysis?.library?.categories.values() ?? []) {
      colours.set(category.id, category.overlay_colour);
    }
    return colours;
  }, [analysis]);

  function placePin(point: Point) {
    setPin(point);
    setMapOpen(true);
  }

  // Once guessed, the pin stays put and the real spot appears beside it.
  let pinHandler: ((point: Point) => void) | undefined = placePin;
  let shownAnswer: Point | null = null;
  let mapSize =
    "h-52 sm:w-72 sm:focus-within:h-[28rem] sm:focus-within:w-[40rem] sm:hover:h-[28rem] sm:hover:w-[40rem]";
  if (mapOpen) {
    mapSize = MAP_OPEN;
  }
  if (guessed) {
    pinHandler = undefined;
    shownAnswer = results[round]!.answer;
    mapSize = MAP_OPEN;
  }

  let modeLabel = "";
  if (daily) {
    modeLabel = "Daily test · ";
  }
  if (practiseClue) {
    modeLabel = "Clue practice · ";
  }

  let guessLabel = "Click the map to guess";
  if (pin) {
    guessLabel = "Guess";
  }

  function playAgain() {
    setRounds(chooseRounds(indexes, sightings));
    setResults([]);
    setRound(0);
    setAnswer(null);
    setCurrent(null);
    setPin(null);
    setMapOpen(false);
  }

  function nextRound() {
    // The last round's "See your score" ends the test, which goes in the history.
    if (rounds && round === rounds.length - 1) {
      const scored = results.map((result, index) => ({
        country: rounds[index]!.country,
        points: result.points,
      }));
      const finished: FinishedTest = { total, rounds: scored };
      if (daily) {
        finished.daily = today;
      }
      setHistory(saveTest(finished));
    }
    setRound(round + 1);
    setCard(null);
    setAnswer(null);
    setCurrent(null);
    setPin(null);
    setMapOpen(false);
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

  function chooseRounds(pool: CountryIndex[], seen: Sightings) {
    if (practiseClue) {
      return clueRounds(seen, practiseClue);
    }
    if (daily) {
      return pickRounds(pool, seededRandom(`geographer-daily-${today}`));
    }
    return pickRounds(pool);
  }

  const start = useEffectEvent((loaded: CountryIndex[], seen: Sightings) => {
    let pool = loaded;
    if (onlyAnalysed) {
      pool = analysedOnly(loaded);
    }
    setIndexes(pool);
    setSightings(seen);
    setDailyDone(null);
    if (daily) {
      setDailyDone(playedDaily(today) ?? null);
    }
    setRounds(chooseRounds(pool, seen));
    setResults([]);
    setRound(0);
    setCard(null);
    setAnswer(null);
    setCurrent(null);
    setPin(null);
    setMapOpen(false);
  });

  useEffect(() => {
    Promise.all([loadAllIndexes(), loadSightings()])
      .then(([loaded, seen]) => start(loaded, seen))
      .catch(() => setFailed(true));
  }, [onlyAnalysed, practiseClue, daily]);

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
  if (dailyDone) {
    return (
      <main className="m-auto max-w-md space-y-3 p-6 text-center">
        <h1 className="text-2xl font-semibold">You've played today's test</h1>
        <p>
          {dailyDone.total.toLocaleString("en")} points. A new one starts at
          midnight UTC.
        </p>
        <p className="space-x-4">
          <Link to="/test" className="text-accent underline">
            Play a free test
          </Link>
          <Link to="/" className="text-accent underline">
            Back to exploring
          </Link>
        </p>
      </main>
    );
  }
  if (rounds.length > 0 && round >= rounds.length) {
    return (
      <main className="h-full overflow-y-auto bg-paper">
        <TestSummary
          rounds={rounds}
          results={results}
          history={history}
          onlyAnalysed={onlyAnalysed}
          daily={daily}
          onPlayAgain={playAgain}
        />
      </main>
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
    <main className="relative h-full w-full overflow-hidden bg-black">
      <h1 className="sr-only">Test: where was this photo taken?</h1>
      <div ref={viewerBoxRef} className="absolute inset-0">
        <MapillaryViewer
          imageId={playing.imageId}
          detections={detections}
          categoryColours={categoryColours}
          onImageChange={handleImageChange}
          onBearingChange={ignoreBearing}
          onHover={handleHover}
          onSelect={handleSelect}
        />
        {card && (
          <FloatingCard
            card={card}
            analysis={analysis}
            photo={current?.photo ?? null}
            onClose={() => setCard(null)}
          />
        )}
      </div>
      <div className="absolute top-3 left-3 z-20 flex items-center gap-2">
        <Link to="/" className={`${PANEL} hover:border-accent`}>
          Quit
        </Link>
        <p className={PANEL}>
          {modeLabel}Round {round + 1} of {rounds.length} ·{" "}
          {total.toLocaleString("en")} points
        </p>
        <ShortcutHelp shortcuts={TEST_KEYS} />
      </div>
      {current && (
        <div className="absolute top-14 right-3 left-3 z-10 sm:top-auto sm:right-auto sm:bottom-2 flex flex-wrap gap-x-3 rounded-sm bg-paper/85 px-2 text-xs [&_a]:inline-block [&_a]:leading-6">
          <MapillaryCredit
            imageId={current.id}
            creator={current.creator}
            linked={guessed}
          />
          <MapCredit />
        </div>
      )}
      {guessed && current && (
        <div className="absolute top-24 right-3 left-3 z-20 sm:top-3 sm:left-auto sm:w-72">
          <RoundReveal
            analysis={analysis}
            country={playing.country}
            imageId={current.id}
          />
        </div>
      )}
      {/* Small in the corner; grows while the pointer or focus is on it. The map
          itself is always drawn at full size and the corner shows its middle:
          if the canvas resized as the box grew, a click made just then would
          straddle two sizes, MapLibre would read it as a drag, and drop it. */}
      <div
        className={`absolute right-3 bottom-3 left-3 z-10 flex flex-col sm:bottom-8 sm:left-auto overflow-hidden rounded-md border border-line bg-paper shadow-lg shadow-black/40 ${mapSize}`}
      >
        <div className="relative min-h-0 flex-1 overflow-hidden">
          <div className="absolute top-1/2 left-1/2 h-[28rem] w-[40rem] -translate-x-1/2 -translate-y-1/2">
            <Suspense fallback={<div className="h-full bg-surface" />}>
              <TestMap pin={pin} onPin={pinHandler} answer={shownAnswer} />
            </Suspense>
          </div>
        </div>
        {!guessed && (
          <div className="flex">
            <button
              type="button"
              disabled={!pin || !answer}
              onClick={guess}
              className="flex-1 bg-accent py-2 font-semibold text-paper disabled:bg-surface disabled:text-muted"
            >
              {guessLabel}
              {pin && (
                <kbd
                  aria-hidden="true"
                  className="ml-2 font-normal opacity-70 pointer-coarse:hidden"
                >
                  Space
                </kbd>
              )}
            </button>
            {mapOpen && (
              <button
                type="button"
                onClick={() => setMapOpen(false)}
                className="border-l border-line px-3 text-sm text-muted hover:text-ink"
              >
                Smaller
              </button>
            )}
            {/* Touch screens have no hover to enlarge the map. */}
            {!mapOpen && (
              <button
                type="button"
                onClick={() => setMapOpen(true)}
                className="hidden border-l border-line px-3 text-sm text-muted pointer-coarse:block"
              >
                Bigger
              </button>
            )}
          </div>
        )}
        {guessed && (
          <div role="status" className="px-3 py-2 text-center">
            <p className="text-sm">
              This was {placeName({ country: playing.country })}.
            </p>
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
              <kbd
                aria-hidden="true"
                className="ml-2 font-normal opacity-70 pointer-coarse:hidden"
              >
                Enter
              </kbd>
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
