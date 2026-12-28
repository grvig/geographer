import {
  type ReactNode,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Link, useParams, useSearchParams } from "react-router";
import ExploreMenu from "../components/ExploreMenu";
import FilterPanel from "../components/FilterPanel";
import FloatingCard from "../components/FloatingCard";
import GoogleMapsLink from "../components/GoogleMapsLink";
import InViewList from "../components/InViewList";
import NoticeHere from "../components/NoticeHere";
import MapCredit from "../components/MapCredit";
import MapillaryCredit from "../components/MapillaryCredit";
import ShortcutHelp from "../components/ShortcutHelp";
import {
  DataError,
  loadCountryIndex,
  pickRandomImage,
} from "../data/loadIndex";
import type { Detection } from "../data/shardSchema";
import {
  DEFAULT_FILTERS,
  filterDetections,
  type Filters,
} from "../lib/filterDetections";
import MapillaryViewer, { type ViewerImage } from "../viewer/MapillaryViewer";
import { useAnalysis } from "../viewer/useAnalysis";
import { useClueCard } from "../viewer/useClueCard";
import { placeName } from "../lib/places";
import { readFlag, writeFlag } from "../lib/remember";
import { sceneClues, sceneOutlines } from "../lib/sceneClues";
import { useIdleAfter } from "../lib/useIdleAfter";
import { useTitle } from "../lib/useTitle";

const NO_DETECTIONS: Detection[] = [];
const PANEL_KEY = "geographer.in-view-open";
const CLUES_ONLY_KEY = "geographer.clues-only";
const EXPLORE_KEYS: [string, string][] = [
  ["N", "Jump to a new spot"],
  ["H", "Hide or show the outlines"],
  ["I", "Open or close the In view list"],
  ["Esc", "Close a pinned card"],
  ["?", "Show or hide this list"],
];
// MapLibre is large and the map is secondary, so it loads after the viewer.
const Minimap = lazy(() => import("../components/Minimap"));

// Messages shown instead of the viewer, centred in the empty window.
function wrap(message: ReactNode) {
  return <main className="flex h-full bg-paper">{message}</main>;
}

export default function ExplorePage() {
  const country = (useParams().country ?? "").toUpperCase();
  useTitle(placeName({ country }));
  const [searchParams, setSearchParams] = useSearchParams();
  const imageId = searchParams.get("image");
  const [failure, setFailure] = useState<"missing" | "offline" | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [image, setImage] = useState<ViewerImage | null>(null);
  const [bearing, setBearing] = useState(0);
  const analysis = useAnalysis(country, image);
  const [filters, setFilters] = useState<Filters>(() => ({
    ...DEFAULT_FILTERS,
    cluesOnly: readFlag(CLUES_ONLY_KEY, false),
  }));
  useEffect(() => {
    writeFlag(CLUES_ONLY_KEY, filters.cluesOnly);
  }, [filters.cluesOnly]);
  const [highlightsOn, setHighlightsOn] = useState(true);
  // The street fills the screen; the list and filters wait behind a button.
  // Remembered between visits, in this browser only.
  const [panelOpen, setPanelOpen] = useState(() => readFlag(PANEL_KEY, false));
  useEffect(() => {
    writeFlag(PANEL_KEY, panelOpen);
  }, [panelOpen]);
  const [minimapOpen, setMinimapOpen] = useState(false);
  const minimapReady = useIdleAfter(image !== null);
  let minimapSize =
    "h-36 w-52 focus-within:h-80 focus-within:w-[28rem] hover:h-80 hover:w-[28rem]";
  let minimapLabel = "Bigger";
  if (minimapOpen) {
    minimapSize = "h-80 w-[28rem] max-w-[calc(100%-1.5rem)]";
    minimapLabel = "Smaller";
  }
  const allDetections = analysis?.image?.detections ?? NO_DETECTIONS;
  const detections = useMemo(
    () => filterDetections(allDetections, filters),
    [allDetections, filters],
  );
  const inViewCount = detections.length + sceneClues(analysis).length;
  // Road lines and the like are listed under Notice here, but outlined and
  // filtered along with the objects.
  const scenes = useMemo(() => sceneOutlines(analysis), [analysis]);
  const outlined = useMemo(() => {
    if (!highlightsOn) {
      return NO_DETECTIONS;
    }
    return [...detections, ...filterDetections(scenes, filters)];
  }, [highlightsOn, detections, scenes, filters]);
  // Only the categories this image has are worth offering as filters.
  const categoriesHere = useMemo(() => {
    const all = [...allDetections, ...scenes];
    const ids = new Set(all.map((detection) => detection.category));
    const known = analysis?.library?.categories;
    return [...ids].flatMap((id) => known?.get(id) ?? []);
  }, [allDetections, scenes, analysis]);
  const categoryColours = useMemo(() => {
    const colours = new Map<string, string>();
    for (const category of analysis?.library?.categories.values() ?? []) {
      colours.set(category.id, category.overlay_colour);
    }
    return colours;
  }, [analysis]);
  const { card, setCard, viewerBoxRef, handleHover, handleSelect } =
    useClueCard();

  // Picking from the list has no pointer position, so the card opens in a
  // corner, below the buttons there.
  const handleListSelect = useCallback(
    (detectionId: string, opener: HTMLElement) => {
      const style = { left: 12, top: 60 };
      setCard({ detectionId, style, pinned: true, opener });
    },
    [setCard],
  );

  // Without an image in the URL, start at a random processed image of the country.
  useEffect(() => {
    if (imageId) {
      return;
    }
    let cancelled = false;
    loadCountryIndex(country)
      .then((index) => {
        if (!cancelled) {
          setSearchParams({ image: pickRandomImage(index) }, { replace: true });
        }
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }
        // A missing file can come back as the app's HTML page, which fails to parse.
        if (error instanceof DataError || error instanceof SyntaxError) {
          setFailure("missing");
        } else {
          setFailure("offline");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [country, imageId, setSearchParams, attempt]);

  function retry() {
    setFailure(null);
    setAttempt(attempt + 1);
  }

  // Dropping the image from the URL makes the effect above pick a new one.
  // It is a history push, so Back returns to the previous spot.
  const jumpToRandomSpot = useCallback(() => {
    setSearchParams({});
  }, [setSearchParams]);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      const typing = event.target instanceof HTMLInputElement;
      const modified = event.ctrlKey || event.metaKey || event.altKey;
      if (event.key === "n" && !typing && !modified) {
        jumpToRandomSpot();
      }
      if (event.key === "h" && !typing && !modified) {
        setHighlightsOn((on) => !on);
      }
      if (event.key === "i" && !typing && !modified) {
        setPanelOpen((open) => !open);
      }
      if (event.key === "Escape") {
        setCard(null);
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("keydown", handleKey);
    };
  }, [jumpToRandomSpot, setCard]);

  // Keep the URL on the current image so the view can be shared or reloaded.
  const handleImageChange = useCallback(
    (next: ViewerImage) => {
      setImage(next);
      setCard(null);
      setSearchParams({ image: next.id }, { replace: true });
    },
    [setSearchParams, setCard],
  );

  if (failure === "missing") {
    return wrap(
      <div role="alert" className="mx-auto my-auto p-6 text-ink">
        <p>There is no imagery to explore for "{country}" yet.</p>
        <Link to="/" className="text-accent underline">
          Choose another country
        </Link>
      </div>,
    );
  }
  if (failure === "offline") {
    return wrap(
      <div role="alert" className="mx-auto my-auto p-6 text-ink">
        <p>The starting points didn't load. Check your connection.</p>
        <button
          type="button"
          onClick={retry}
          className="mt-2 rounded-sm border border-line px-3 py-1 hover:border-accent"
        >
          Try again
        </button>
      </div>,
    );
  }
  if (!imageId) {
    return wrap(
      <p role="status" className="m-auto p-6 text-muted">
        Picking a starting point…
      </p>,
    );
  }
  return (
    <main className="relative h-full w-full overflow-hidden bg-black">
      <h1 className="sr-only">Explore {placeName({ country })}</h1>
      <div ref={viewerBoxRef} className="absolute inset-0">
        <MapillaryViewer
          imageId={imageId}
          detections={outlined}
          categoryColours={categoryColours}
          onImageChange={handleImageChange}
          onBearingChange={setBearing}
          onHover={handleHover}
          onSelect={handleSelect}
        />
        <ExploreMenu>
          <button
            type="button"
            onClick={jumpToRandomSpot}
            className="rounded-md border border-line bg-paper/95 px-3 py-1.5 text-sm hover:border-accent"
          >
            New spot <kbd className="text-muted pointer-coarse:hidden">N</kbd>
          </button>
          <ShortcutHelp shortcuts={EXPLORE_KEYS} />
        </ExploreMenu>
        {image && (
          <div className="absolute top-14 right-3 left-3 z-10 sm:top-auto sm:right-auto sm:bottom-2 flex flex-wrap items-center gap-x-3 rounded-sm bg-paper/85 px-2 text-xs [&_a]:inline-block [&_a]:leading-6">
            <MapillaryCredit imageId={image.id} creator={image.creator} />
            <MapCredit />
            <GoogleMapsLink lat={image.lat} lon={image.lon} />
          </div>
        )}
        {image && (
          // Small in the corner; grows while the pointer or focus is on it, or
          // with the button on touch screens, which have no hover.
          <div
            className={`absolute right-3 bottom-3 z-10 overflow-hidden sm:bottom-8 rounded-md border border-line shadow-lg shadow-black/40 transition-[width,height] duration-200 ${minimapSize}`}
          >
            <Suspense fallback={<div className="h-full bg-surface" />}>
              {minimapReady && (
                <Minimap lat={image.lat} lon={image.lon} bearing={bearing} />
              )}
            </Suspense>
            <button
              type="button"
              aria-pressed={minimapOpen}
              onClick={() => setMinimapOpen(!minimapOpen)}
              className="absolute top-1 left-1 hidden rounded-sm bg-paper/90 px-2 py-0.5 text-xs pointer-coarse:block"
            >
              {minimapLabel}
            </button>
          </div>
        )}
        {card && (
          <FloatingCard
            card={card}
            analysis={analysis}
            photo={image?.photo ?? null}
            onClose={() => setCard(null)}
          />
        )}
      </div>
      {image && (
        <div className="absolute top-3 right-3 z-20 flex max-h-[calc(100%-13rem)] w-72 flex-col items-end gap-2">
          <button
            type="button"
            aria-expanded={panelOpen}
            aria-controls="explore-panel"
            onClick={() => setPanelOpen(!panelOpen)}
            className="rounded-md border border-line bg-paper/95 px-3 py-1.5 text-sm hover:border-accent"
          >
            In view ({inViewCount}){" "}
            <kbd className="text-muted pointer-coarse:hidden">I</kbd>
          </button>
          {panelOpen && (
            <aside
              id="explore-panel"
              className="flex w-full min-h-0 flex-col gap-3 overflow-y-auto rounded-md border border-line bg-paper/95 p-3"
            >
              <InViewList
                analysis={analysis}
                detections={detections}
                selectedId={card?.detectionId ?? null}
                onSelect={handleListSelect}
              />
              <NoticeHere analysis={analysis} />
              {categoriesHere.length > 0 && (
                <>
                  <button
                    type="button"
                    aria-pressed={!highlightsOn}
                    onClick={() => setHighlightsOn(!highlightsOn)}
                    className="rounded-sm border border-line px-3 py-1.5 text-left hover:border-accent"
                  >
                    Hide highlights{" "}
                    <kbd className="text-muted pointer-coarse:hidden">H</kbd>
                  </button>
                  <FilterPanel
                    categories={categoriesHere}
                    filters={filters}
                    onChange={setFilters}
                  />
                </>
              )}
            </aside>
          )}
        </div>
      )}
    </main>
  );
}
