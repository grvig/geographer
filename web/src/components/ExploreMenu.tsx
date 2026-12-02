import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import CountryPicker from "./CountryPicker";

const ITEM = "block py-1 hover:text-accent";

// The way out of the full-screen explorer: other countries and the other pages.
// children: buttons the page adds to the same row.
export default function ExploreMenu({ children }: { children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="absolute top-3 left-3 z-20 w-72">
      <div className="flex items-center gap-2">
        <Link
          to="/clues"
          aria-label="Geographer clue library"
          className="rounded-md border border-line bg-paper/95 p-1.5"
        >
          <img
            src={`${import.meta.env.BASE_URL}favicon.svg`}
            alt=""
            className="size-6"
          />
        </Link>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="explore-menu"
          onClick={() => setOpen(!open)}
          className="rounded-md border border-line bg-paper/95 px-3 py-1.5 text-sm hover:border-accent"
        >
          Menu
        </button>
        {children}
      </div>
      {open && (
        <nav
          id="explore-menu"
          aria-label="Explore menu"
          className="mt-2 space-y-3 rounded-md border border-line bg-paper/95 p-3 text-sm"
        >
          <div>
            <p className="text-xs tracking-wider text-muted uppercase">
              Switch country
            </p>
            <CountryPicker compact />
          </div>
          <div className="border-t border-line pt-2">
            <Link to="/test" className={ITEM}>
              Test yourself: 5 rounds
            </Link>
            <Link to="/test?daily" className={ITEM}>
              Today's daily test
            </Link>
            <Link to="/test?places=analysed" className={ITEM}>
              Test on analysed places only
            </Link>
            <Link to="/clues" className={ITEM}>
              Clue library
            </Link>
            <Link to="/about" className={ITEM}>
              About and credits
            </Link>
          </div>
        </nav>
      )}
    </div>
  );
}
