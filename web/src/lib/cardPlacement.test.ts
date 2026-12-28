import { describe, expect, it } from "vitest";
import { placeCard } from "./cardPlacement";

describe("placeCard", () => {
  it("opens towards the larger free area around the pointer", () => {
    expect(placeCard(100, 50, 800, 600)).toEqual({ left: 116, top: 66 });
    expect(placeCard(700, 500, 800, 600)).toEqual({ right: 116, bottom: 116 });
  });

  it("leaves room for the tallest card with the pointer halfway up", () => {
    expect(placeCard(100, 290, 800, 600)).toEqual({ left: 116, top: 172 });
    expect(placeCard(100, 310, 800, 600)).toEqual({ left: 116, bottom: 172 });
  });

  it("keeps the card on a phone's narrow screen", () => {
    expect(placeCard(150, 100, 375, 800)).toEqual({ left: 47, top: 116 });
    expect(placeCard(200, 100, 375, 800)).toEqual({ right: 47, top: 116 });
  });
});
