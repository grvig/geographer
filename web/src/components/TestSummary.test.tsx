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
    render(
      <MemoryRouter>
        <TestSummary
          rounds={rounds}
          results={results}
          onPlayAgain={onPlayAgain}
        />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading")).toHaveTextContent(
      "6,839 of 10,000 points",
    );
    const rows = screen.getAllByRole("row");
    expect(rows[2]).toHaveTextContent("India2,000 km1,839");
    fireEvent.click(screen.getByRole("button", { name: "Play again" }));
    expect(onPlayAgain).toHaveBeenCalled();
  });
});
