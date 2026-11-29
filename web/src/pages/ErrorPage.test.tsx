import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import ErrorPage from "./ErrorPage";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ErrorPage", () => {
  it("replaces a page whose code failed to load", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const router = createMemoryRouter([
      {
        path: "/",
        lazy: async () => {
          throw new TypeError("Failed to fetch dynamically imported module");
        },
        errorElement: <ErrorPage />,
      },
    ]);
    render(<RouterProvider router={router} />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This page didn't load",
    );
    expect(screen.getByRole("button", { name: "Reload" })).toBeInTheDocument();
  });
});
