import type { ComponentType } from "react";
import type { RouteObject } from "react-router";
import Layout from "./components/Layout";
import ErrorPage from "./pages/ErrorPage";
import NotFoundPage from "./pages/NotFoundPage";
import StartPage from "./pages/StartPage";

// Pages other than the start page load their code when first opened, so the
// home page doesn't wait for the street-level viewer.
function page(load: () => Promise<{ default: ComponentType }>) {
  return async () => {
    const module = await load();
    return { Component: module.default };
  };
}

// Pages inside the site frame (header, footer). Exploring fills the whole window
// instead, like being dropped into the street.
const framed: RouteObject[] = [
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
  framed.push({
    path: "curate",
    lazy: page(() => import("./curate/CuratePage")),
  });
}

framed.push({
  path: "*",
  element: <NotFoundPage />,
});

export const routes: RouteObject[] = [
  {
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <StartPage /> },
      {
        path: "explore/:country",
        lazy: page(() => import("./pages/ExplorePage")),
      },
      {
        path: "test",
        lazy: page(() => import("./pages/TestPage")),
      },
      { element: <Layout />, children: framed },
    ],
  },
];
