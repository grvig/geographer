import { useEffect } from "react";

// "France · Geographer" in the browser tab and history; just "Geographer"
// without a page name.
export function useTitle(page?: string) {
  useEffect(() => {
    let title = "Geographer";
    if (page) {
      title = `${page} · Geographer`;
    }
    document.title = title;
  }, [page]);
}
