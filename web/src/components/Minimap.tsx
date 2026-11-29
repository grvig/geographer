import { useEffect, useRef } from "react";
import { Map as MapLibreMap, Marker, setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import "maplibre-gl/dist/maplibre-gl.css";

// MapLibre looks for its worker next to its own module, which breaks once Vite
// bundles it, so Vite ships the worker file and we point MapLibre at it.
setWorkerUrl(workerUrl);

// Free OpenFreeMap style: no key, attribution is added by MapLibre from the style.
const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";

const HEADING_ICON = `
<svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
  <path d="M14 2 L22 22 L14 17 L6 22 Z" fill="#4ade80" stroke="#1c1917" stroke-width="1.5"/>
</svg>`;

type Props = {
  lat: number;
  lon: number;
  // Compass heading in degrees, 0 = north
  bearing: number;
};

export default function Minimap({ lat, lon, bearing }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<Marker | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }
    // MapLibre's own credit box would cover most of a small corner map, so the
    // explorer's credit bar shows the map credit instead (MapCredit).
    const map = new MapLibreMap({
      container,
      style: STYLE_URL,
      zoom: 15,
      attributionControl: false,
    });
    const element = document.createElement("div");
    element.innerHTML = HEADING_ICON;
    const marker = new Marker({ element, rotationAlignment: "map" });
    marker.setLngLat([0, 0]);
    marker.addTo(map);
    mapRef.current = map;
    markerRef.current = marker;
    // The map grows on hover, and MapLibre only redraws for a new size when told.
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(() => map.resize());
      observer.observe(container);
    }
    return () => {
      observer?.disconnect();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) {
      return;
    }
    map.jumpTo({ center: [lon, lat] });
    marker.setLngLat([lon, lat]);
    marker.setRotation(bearing);
  }, [lat, lon, bearing]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="Minimap"
      className="h-full w-full"
    />
  );
}
