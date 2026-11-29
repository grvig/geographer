export type Point = { lat: number; lon: number };

const EARTH_RADIUS_KM = 6371;
export const MAX_POINTS = 5000;
// Points fall off exponentially with distance: about 1,840 at 2,000 km off,
// about 410 at 5,000 km, and a near-perfect guess keeps all 5,000.
const FALLOFF_KM = 2000;

function radians(degrees: number) {
  return (degrees * Math.PI) / 180;
}

// Great-circle distance (haversine).
export function distanceKm(a: Point, b: Point) {
  const dLat = radians(b.lat - a.lat);
  const dLon = radians(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(a.lat)) *
      Math.cos(radians(b.lat)) *
      Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function roundPoints(km: number) {
  return Math.round(MAX_POINTS * Math.exp(-km / FALLOFF_KM));
}

// "350 m" up close, "12 km" further out, "1,234 km" across continents.
export function formatDistance(km: number) {
  if (km < 1) {
    return `${Math.round(km * 1000)} m`;
  }
  return `${Math.round(km).toLocaleString("en")} km`;
}
