import { render, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { routes } from "../routes";

// Renders the real route tree at the given URL, as the browser would, once the
// page's code has loaded (most pages are loaded lazily).
export async function renderRoute(url: string) {
  const router = createMemoryRouter(routes, { initialEntries: [url] });
  const result = render(<RouterProvider router={router} />);
  // Generous: the explorer's code is large and test files run in parallel.
  await waitFor(
    () => {
      // The router finishes first; React paints the page a moment later.
      const painted = result.container.childElementCount > 0;
      if (!router.state.initialized || !painted) {
        throw new Error("The page is still loading");
      }
    },
    { timeout: 10000 },
  );
  return result;
}
