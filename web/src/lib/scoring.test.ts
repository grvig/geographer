import { describe, expect, it } from "vitest";
import { distanceKm, formatDistance, MAX_POINTS, roundPoints } from "./scoring";

const paris = { lat: 48.8566, lon: 2.3522 };
const bengaluru = { lat: 12.9716, lon: 77.5946 };

describe("distanceKm", () => {
  it("measures along the earth's surface", () => {
    expect(distanceKm(paris, paris)).toBe(0);
    // Paris to Bengaluru is about 7,860 km.
    expect(distanceKm(paris, bengaluru)).toBeCloseTo(7860, -2);
    expect(distanceKm(bengaluru, paris)).toBeCloseTo(
      distanceKm(paris, bengaluru),
    );
  });
});

describe("roundPoints", () => {
  it("gives everything for a spot-on guess and less the further off", () => {
    expect(roundPoints(0)).toBe(MAX_POINTS);
    expect(roundPoints(2000)).toBe(1839);
    expect(roundPoints(5000)).toBe(410);
    expect(roundPoints(20000)).toBe(0);
  });
});

describe("formatDistance", () => {
  it("uses metres up close and kilometres further out", () => {
    expect(formatDistance(0.35)).toBe("350 m");
    expect(formatDistance(12.4)).toBe("12 km");
    expect(formatDistance(1234.4)).toBe("1,234 km");
  });
});
