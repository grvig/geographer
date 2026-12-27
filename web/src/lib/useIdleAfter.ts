import { useEffect, useState } from "react";

// How long to wait at most, for browsers that stay busy.
const LONGEST_WAIT = 2000;

// Turns true once the browser has a quiet moment after `started` does, for work
// that shouldn't slow down what the page is there for. It then stays true.
export function useIdleAfter(started: boolean) {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (!started) {
      return;
    }
    // Safari has no requestIdleCallback.
    if (typeof requestIdleCallback === "undefined") {
      const timer = setTimeout(() => setIdle(true), 200);
      return () => clearTimeout(timer);
    }
    const request = requestIdleCallback(() => setIdle(true), {
      timeout: LONGEST_WAIT,
    });
    return () => cancelIdleCallback(request);
  }, [started]);
  return idle;
}
