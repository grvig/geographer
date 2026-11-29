import type { ComponentType } from "react";
import type { RouteObject } from "react-router";
import Layout from "./components/Layout";
import ErrorPage from "./pages/ErrorPage";
import HomePage from "./pages/HomePage";
import NotFoundPage from "./pages/NotFoundPage";

// Pages other than the start page load their code when first opened, so the
// home page doesn't wait for the street-level viewer.
function page(load: () => Promise<{ default: ComponentType }>) {
  return async () => {
    const module = await load();
    return { Component: module.default };
  };
}

const pages: RouteObject[] = [
  {
    index: true,
    element: <HomePage />,
  },
  {
    path: "explore/:country",
    lazy: page(() => import("./pages/ExplorePage")),
  },
  {
    path: "clues",
    lazy: page(() => import("./pages/LibraryPage")),
  },
  {
    path: "clues/:id",
    lazy: page(() => import("./pages/CluePage")),
  },
  {
    path: "about",
    lazy: page(() => import("./pages/AboutPage")),
  },
];

// The review page needs the local curation server, so it only exists in
// development; the production build drops this branch and the page with it.
if (import.meta.env.DEV) {
  pages.push({
    path: "curate",
    lazy: page(() => import("./curate/CuratePage")),
  });
}

pages.push({
  path: "*",
  element: <NotFoundPage />,
});

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    // Errors show inside the layout, so the header and footer stay.
    children: [{ errorElement: <ErrorPage />, children: pages }],
  },
];
