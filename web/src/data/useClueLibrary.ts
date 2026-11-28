import { useEffect, useState } from "react";
import { loadClues, type ClueLibrary } from "./loadClues";

type State = { library: ClueLibrary | null; failed: boolean };

// The clue library for pages that need all of it (the library and clue pages).
export function useClueLibrary(): State {
  const [state, setState] = useState<State>({ library: null, failed: false });
  useEffect(() => {
    let cancelled = false;
    loadClues()
      .then((library) => {
        if (!cancelled) {
          setState({ library, failed: false });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setState({ library: null, failed: true });
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return state;
}
