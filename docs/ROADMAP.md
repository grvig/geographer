# Roadmap

Built in vertical slices so something visible works early. Each milestone lists what "done" means.
The clue content to add next, country by country, is in [CLUE_PLAN.md](CLUE_PLAN.md).

## M0: Scaffold

- [x] Gitignore, editorconfig, gitattributes, README stub
- [x] Licences: MIT for code, CC-BY-SA 4.0 for `content/`
- [x] Vite + React + TypeScript app runs, with Tailwind and React Router
- [x] ESLint, Prettier, type-check and Vitest wired into `npm run check`
- [x] Python package `geographer_pipeline` with a CLI entry point
- [x] pytest and ruff run green
- [x] Content skeleton and architecture doc

## M1: Walk around

- [x] App layout, not-found page
- [x] Country index schema and loader
- [x] Country picker
- [x] Random start point, and a new random spot on demand (N)
- [x] MapillaryJS viewer with a clear missing-token state
- [x] Minimap (MapLibre + OpenFreeMap) with position and heading
- [x] Mapillary attribution and "Open in Google Maps" link
- [x] Explore page with the image id in the URL
- [x] Pipeline command that builds `index/<CC>.json` from Mapillary coverage tiles
- [x] Loading and error states, keyboard access
- [x] Start points for India, the US, Brazil, Russia and France

## M2: Fake highlights

- [x] Clue and category JSON Schemas
- [x] Matching zod schemas in the site
- [x] `content validate` and `content build` commands, with admin1 spelling checks
- [x] First draft clues (Indian milestones, French bollard)
- [x] Hand-written sample shard
- [x] Outlines drawn with the TagComponent, colour-coded by category
- [x] Hover card: descriptor, meaning, regions, confidence, look-alikes, location warning
- [x] Reference photo next to the scene crop in the card
- [x] Click to pin a card
- [x] "In view" sidebar
- [x] Filters: categories, minimum confidence, verified only
- [x] Keyboard shortcut H toggles highlights
- [x] "No analysis for this image yet" state

## M3: Real detections

- [x] Mapillary client with retries, backoff and rate limiting
- [x] SQLite cache for images and detections (embeddings join it in M4)
- [x] Area fetch through coverage tiles, image download
- [x] Detection decoding (vector tile to normalised polygons), with a visual check
- [x] OWLv2 detector with per-category thresholds, NMS and minimum size
- [x] Merging Mapillary and OWLv2 detections
- [x] Crops from `thumb_2048_url` with 15% padding
- [x] Shard export for one area, with a schema version
- [x] Analysed images used as start points on the site

## M4: Real matching

- [x] CLIP embeddings for crops, references and clue descriptions
- [x] Visual + text scoring with configurable weight
- [x] Softmax confidence and abstaining, with "none of these" per category
- [x] Offline reverse geocoding and the look-alike flag
- [x] Alternatives shown in the card, and closest guesses on unknown objects
- [x] **MVP:** India plus about 3 more countries; bollards, utility poles and 1–2 more categories (France, Brazil, India, Russia and the United States, in 20 areas; bollards, poles, sign backs, chevrons, kilometre markers, kerbs and road lines. India's first clues are its black and yellow kerbs, black chevrons on yellow and a yellow-topped milestone)

## M5: Curation tool

- [x] Local FastAPI server and dev-only review route
- [x] Review queue, lowest confidence first
- [x] Accept, relabel, reject, unknown variant, use as reference
- [x] Reference authoring into `content/refs/`
- [x] Verified flag flowing into shards
- [x] `ATTRIBUTION.md` generated from reference metadata

## M6: Eval and probe

- [x] Held-out split and eval script (reference photos with their own drive held out, plus labelled detections)
- [x] Report: per-category top-1 accuracy, abstention rate, most-confused pairs
- [x] Threshold, margin, temperature and weight tuning (`eval --sweep`; weight 0.5 since 2026-12-12)
- [x] Logistic-regression probe per category once there are enough labels (built and judged on unseen drives; on for kerbs and sign backs, where it beats the references)

## M7: Scene clues

- [x] Whole-image comparison against scene clues (the ground of each photo; road lines first)
- [ ] Segment comparison, for soil and vegetation (waits for a clue: none is planned yet, and Mapillary traced bare
      ground over more than 2% of the photo in only a few of those checked)
- [x] "Notice here" panel with the top three
- [x] Region outlines from Mapillary segments (road lines; the site draws them like an object's outline)

## M8: Clue library

- [x] Browse by country, region and category
- [x] Clue pages with references, regions, look-alikes and sources
- [x] Look-alike side-by-side comparison
- [x] Search

## Full-screen explorer and test mode

- [x] Explore fills the window: corner menu, folding In view panel, corner minimap, credit bar
- [x] Opening the site drops you into a random analysed spot
- [x] Only countries with analysed imagery are offered
- [x] Test: five rounds, guess on a world map, up to 5,000 points a round
- [x] Test: each round's result, then the clues in that photo
- [x] Test: final summary, play again, past totals kept in the browser
- [x] Test on analysed places only, with clue cards on the revealed outlines
- [x] Phone layouts, tapping an outline for its card, and tap-to-enlarge maps for touch screens
- [x] Clue pages link to real places where the clue was found; library tiles show how often
- [x] Test history per round, averages by country, daily test, practising one clue

## M9: Polish and ship

- [x] Lazy shard loading and code splitting
- [x] Empty and error states everywhere
- [x] Accessibility audit and fixes (axe finds nothing on any page; the test and the clue cards work from the keyboard)
- [x] Performance budget and Lighthouse pass (library pages 98 or more; script sizes are held by `test:e2e`)
- [x] Browser end-to-end smoke tests (`npm run test:e2e`, in the installed Chrome)
- [x] About and credits page
- [x] README with GIFs and setup instructions
- [ ] Live on Vercel

## M10: Stretch

- [ ] In-browser analysis with transformers.js (OWLv2 + CLIP, WebGPU) and a fallback
- [ ] Upload your own photo and get the same highlights
