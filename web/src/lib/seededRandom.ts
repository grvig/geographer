// A repeatable stand-in for Math.random: the same seed always gives the same
// sequence, so the daily test is the same five places for everyone. It hashes
// the seed text, then runs mulberry32, a small well-known 32-bit generator.
export function seededRandom(seed: string): () => number {
  let hash = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    hash = Math.imul(hash ^ seed.charCodeAt(i), 3432918353);
    hash = (hash << 13) | (hash >>> 19);
  }
  let state = hash >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The day the daily test belongs to. UTC, so every time zone shares one test.
export function todayUtc(now = new Date()) {
  return now.toISOString().slice(0, 10);
}
