// Small per-browser preferences, such as whether a panel was left open. Storage
// can be blocked (private windows), so these never fail: they just forget.

export function readFlag(key: string, fallback: boolean) {
  try {
    const value = localStorage.getItem(key);
    if (value === null) {
      return fallback;
    }
    return value === "true";
  } catch {
    return fallback;
  }
}

export function writeFlag(key: string, value: boolean) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // Not remembered this time; nothing else depends on it.
  }
}
