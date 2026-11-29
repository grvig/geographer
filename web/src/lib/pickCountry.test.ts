import { describe, expect, it } from "vitest";
import { pickCountry } from "./pickCountry";

const country = (code: string, analysed_count: number) => ({
  code,
  name: code,
  image_count: 500,
  analysed_count,
});

describe("pickCountry", () => {
  it("weighs countries by how much of them is analysed", () => {
    const countries = [country("IN", 0), country("FR", 30), country("BR", 10)];
    expect(pickCountry(countries, () => 0)).toBe("FR");
    expect(pickCountry(countries, () => 0.74)).toBe("FR");
    expect(pickCountry(countries, () => 0.76)).toBe("BR");
  });

  it("has nothing to offer when nothing is analysed", () => {
    expect(pickCountry([country("IN", 0)])).toBeNull();
  });
});
