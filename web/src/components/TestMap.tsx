import type { Feature, LineString } from "geojson";
import { useEffect, useEffectEvent, useRef } from "react";
import { type GeoJSONSource, Map as MapLibreMap, Marker } from "maplibre-gl";
import { STYLE_URL } from "../lib/mapSetup";
import type { Point } from "../lib/scoring";

type Props = {
  // The player's guess, if placed.
  pin: Point | null;
  // Called with the clicked spot; left out once the round has been guessed.
  onPin?: (point: Point) => void;
  // Where the photo really was, shown with a line to the pin after guessing.
  answer?: Point | null;
};

const PIN_COLOUR = "#4ade80";
const ANSWER_COLOUR = "#f5f5f4";
const LINE = "guess-line";

function showLine(map: MapLibreMap, pin: Point, answer: Point) {
  const line: Feature<LineString> = {
    type: "Feature",
    properties: {},
    geometry: {
      type: "LineString",
      coordinates: [
        [pin.lon, pin.lat],
        [answer.lon, answer.lat],
      ],
    },
  };
  const source = map.getSource<GeoJSONSource>(LINE);
  if (source) {
    source.setData(line);
  } else {
    map.addSource(LINE, { type: "geojson", data: line });
    map.addLayer({
      id: LINE,
      type: "line",
      source: LINE,
      paint: {
        "line-color": ANSWER_COLOUR,
        "line-width": 2,
        "line-dasharray": [2, 2],
      },
    });
  }
  const west = Math.min(pin.lon, answer.lon);
  const east = Math.max(pin.lon, answer.lon);
  const south = Math.min(pin.lat, answer.lat);
  const north = Math.max(pin.lat, answer.lat);
  map.fitBounds(
    [
      [west, south],
      [east, north],
    ],
    // Markers stand up from their point, so more room above than below.
    {
      padding: { top: 90, bottom: 50, left: 70, right: 70 },
      maxZoom: 13,
      duration: 0,
    },
  );
}

function hideLine(map: MapLibreMap) {
  if (map.getLayer(LINE)) {
    map.removeLayer(LINE);
  }
  if (map.getSource(LINE)) {
    map.removeSource(LINE);
  }
}

// The world map the test is played on.
export default function TestMap({ pin, onPin, answer = null }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const pinRef = useRef<Marker | null>(null);
  const answerRef = useRef<Marker | null>(null);
  // The map is created once; this always calls the latest onPin.
  const handleClick = useEffectEvent((point: Point) => onPin?.(point));

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }
    const map = new MapLibreMap({
      container,
      style: STYLE_URL,
      center: [10, 25],
      zoom: 0.6,
      attributionControl: false,
    });
    map.on("click", (event) => {
      handleClick({ lat: event.lngLat.lat, lon: event.lngLat.lng });
    });
    // The map grows on hover, and MapLibre only redraws for a new size when told.
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(() => map.resize());
      observer.observe(container);
    }
    mapRef.current = map;
    return () => {
      observer?.disconnect();
      map.remove();
      mapRef.current = null;
      pinRef.current = null;
      answerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }
    if (!pin) {
      pinRef.current?.remove();
      pinRef.current = null;
      return;
    }
    if (!pinRef.current) {
      pinRef.current = new Marker({ color: PIN_COLOUR })
        .setLngLat([0, 0])
        .addTo(map);
    }
    pinRef.current.setLngLat([pin.lon, pin.lat]);
  }, [pin]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }
    if (!answer || !pin) {
      answerRef.current?.remove();
      answerRef.current = null;
      if (map.isStyleLoaded()) {
        hideLine(map);
      }
      return;
    }
    if (!answerRef.current) {
      answerRef.current = new Marker({ color: ANSWER_COLOUR })
        .setLngLat([0, 0])
        .addTo(map);
    }
    answerRef.current.setLngLat([answer.lon, answer.lat]);
    if (map.isStyleLoaded()) {
      showLine(map, pin, answer);
    } else {
      map.once("load", () => showLine(map, pin, answer));
    }
  }, [answer, pin]);

  let cursor = "";
  if (onPin) {
    cursor = "cursor-crosshair";
  }
  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="Guess map"
      className={`h-full w-full ${cursor}`}
    />
  );
}
