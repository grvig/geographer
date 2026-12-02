import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import TestSummary from "./TestSummary";

describe("TestSummary", () => {
  it("adds up the rounds and offers another go", () => {
    const rounds = [
      { country: "FR", imageId: "1" },
      { country: "IN", imageId: "2" },
    ];
    const results = [
      { km: 0.2, points: 5000 },
      { km: 2000, points: 1839 },
    ];
    const onPlayAgain = vi.fn();
    const history = [
      { at: "2026-11-28T10:00:00Z", total: 7200, rounds: [] },
      { at: "2026-11-29T10:00:00Z", total: 4100, rounds: [] },
      {
        at: "2026-11-30T10:00:00Z",
        total: 6839,
        rounds: [
          { country: "FR", points: 5000 },
          { country: "IN", points: 1839 },
        ],
      },
    ];
    render(
      <MemoryRouter>
        <TestSummary
          rounds={rounds}
          results={results}
          history={history}
          onlyAnalysed={false}
          daily={false}
          onPlayAgain={onPlayAgain}
        />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "6,839 of 10,000 points",
    );
    const rows = screen.getAllByRole("row");
    expect(rows[2]).toHaveTextContent("India2,000 km1,839");
    expect(screen.getByRole("link", { name: "India" })).toHaveAttribute(
      "href",
      "/explore/in?image=2",
    );
    fireEvent.click(screen.getByRole("button", { name: "Play again" }));
    expect(onPlayAgain).toHaveBeenCalled();
    expect(
      screen.getByRole("link", { name: "Play only analysed places" }),
    ).toHaveAttribute("href", "/test?places=analysed");
    expect(
      screen.getByRole("link", { name: "Today's daily test" }),
    ).toHaveAttribute("href", "/test?daily");
    expect(screen.getByText("Best so far: 7,200")).toBeInTheDocument();
    expect(screen.getByText("Before this: 7,200 · 4,100")).toBeInTheDocument();
    const byCountry = screen.getByText("By country, weakest first:");
    expect(byCountry.nextElementSibling).toHaveTextContent(
      "India: 1,839 on average over 1 round",
    );
  });
});
