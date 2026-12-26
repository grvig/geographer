import { defineConfig } from "@playwright/test";

// An unusual port, so the tests don't collide with a dev server.
const PORT = 4319;

// Runs against the production build in the installed Chrome, so nothing extra
// has to be downloaded. Build first: `npm run test:e2e` does both.
export default defineConfig({
  testDir: "e2e",
  testMatch: "*.e2e.ts",
  outputDir: "node_modules/.cache/e2e",
  timeout: 60000,
  workers: 2,
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: "chrome",
    viewport: { width: 1280, height: 800 },
  },
  webServer: {
    command: `npm run preview -- --port ${PORT} --strictPort`,
    port: PORT,
  },
});
