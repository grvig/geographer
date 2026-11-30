import { Link, NavLink, Outlet } from "react-router";

const NAV_LINK =
  "py-1 text-muted hover:text-ink aria-[current=page]:text-ink aria-[current=page]:underline aria-[current=page]:decoration-accent aria-[current=page]:decoration-2";

export default function Layout() {
  return (
    <div className="flex h-full flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-paper focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <header className="flex items-center gap-8 border-b border-line px-6 py-2.5">
        <Link
          to="/"
          className="flex items-center gap-2 font-display text-xl font-semibold"
        >
          <img
            src={`${import.meta.env.BASE_URL}favicon.svg`}
            alt=""
            className="size-6"
          />
          Geographer
        </Link>
        <nav aria-label="Main" className="flex gap-5 text-sm">
          <NavLink to="/" end className={NAV_LINK}>
            Explore
          </NavLink>
          <NavLink to="/test" className={NAV_LINK}>
            Test
          </NavLink>
          <NavLink to="/clues" className={NAV_LINK}>
            Clues
          </NavLink>
          <NavLink to="/about" className={NAV_LINK}>
            About
          </NavLink>
        </nav>
      </header>
      {/* The page scrolls inside main, so the header and footer stay put and
          long pages never slide under the footer. */}
      <main
        id="main"
        tabIndex={-1}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto focus:outline-none"
      >
        <Outlet />
      </main>
      <footer className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line px-6 py-2 text-xs text-muted">
        <p>
          Street-level imagery from{" "}
          <a
            className="underline hover:text-ink"
            href="https://www.mapillary.com"
          >
            Mapillary
          </a>{" "}
          contributors, licensed{" "}
          <a
            className="underline hover:text-ink"
            href="https://creativecommons.org/licenses/by-sa/4.0/"
          >
            CC-BY-SA 4.0
          </a>
          .
        </p>
        <Link to="/about" className="underline hover:text-ink">
          Credits
        </Link>
      </footer>
    </div>
  );
}
