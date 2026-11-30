import { useEffect, useEffectEvent, useRef } from "react";
import { Map as MapLibreMap, Marker } from "maplibre-gl";
import { STYLE_URL } from "../lib/mapSetup";
import type { Point } from "../lib/scoring";

type Props = {
  // The player's guess, if placed.
  pin: Point | null;
  // Called with the clicked spot; left out once the round has been guessed.
  onPin?: (point: Point) => void;
};

const PIN_COLOUR = "#4ade80";

// The world map the test is played on.
export default function TestMap({ pin, onPin }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const pinRef = useRef<Marker | null>(null);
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
