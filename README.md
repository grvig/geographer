# Geographer

Learn GeoGuessr-style geography by exploring real street-level imagery.

Opening the site drops you into a real street, full screen. Look around and walk freely: objects
that are known geography clues (bollards, kilometre markers, utility poles, sign backs and more)
are outlined. Hover one to learn what it is, where it points, how sure the match is, and which
look-alikes to watch out for.

![Hovering a chevron sign in France, then the centre line of an American road: each opens a card about the clue](docs/media/explore.gif)

- **Explore** has no scores or timers. The menu switches country and opens the clue library, where
  every clue has its own page with reference photos, look-alikes side by side, and links to real
  places where it was found. Press **?** for the keyboard shortcuts.
- **Test yourself** is five rounds without outlines: guess each place on a world map for up to
  5,000 points, then see which clues in the photo could have told you. Your past totals are kept
  in your browser. "Test on analysed places only" keeps to photos that have clues to reveal, the
  **daily test** is the same five places for everyone each day, and a clue's page can start a test
  on the places where that clue was found. The summary shows your average by country, weakest first.

![A round of the test: guessing on the world map, then seeing the answer and the clues in the photo](docs/media/test.gif)

Both work on phones: tap an outline to open its card, and "Bigger" to enlarge a map.

Photos in the recordings are from Mapillary, by jitenshaniko, marker_geo and thepriben,
[CC-BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Maps are OpenFreeMap, © OpenMapTiles,
data from OpenStreetMap.

## How it works

- Imagery comes from [Mapillary](https://www.mapillary.com) (CC-BY-SA 4.0).
- An offline Python pipeline finds objects in the images and matches them visually against a
  hand-written clue database.
- A static React site shows the imagery with the precomputed results.

## Repository layout

| Folder      | What it holds                                        |
| ----------- | ---------------------------------------------------- |
| `web/`      | The static site (TypeScript, React, Vite)            |
| `pipeline/` | The offline detection and matching pipeline (Python) |
| `content/`  | The clue database and reference images               |
| `docs/`     | Roadmap and architecture notes                       |

## Setup

Both parts need a Mapillary client token. Register an application with read access at
<https://www.mapillary.com/dashboard/developers> and copy its client token (it starts with `MLY|`).
Client tokens are meant to be used in the browser, but keep them out of git: the env files below are ignored.

### Website

Needs Node 22.14 or newer.

```sh
cd web
npm install
cp .env.example .env.local   # then set VITE_MAPILLARY_TOKEN
npm run dev
```

`npm run check` runs the type check, lint, format check and tests. `npm run test:e2e` builds the site
and plays through it in your installed Chrome (exploring, the test, a phone screen, accessibility and
script sizes), so it needs the token and a connection.

### Pipeline

Needs Python 3.11 or newer. Keep the virtual environment outside any synced folder, since the
machine-learning packages are several gigabytes.

Install PyTorch first, picking the CUDA build for your driver from
<https://pytorch.org/get-started/locally/>. Installing it through `requirements.txt` would pull in
the CPU-only build. Detection runs on a 4 GB laptop GPU, and on the CPU too (slowly).

```sh
python -m venv ~/.venvs/geographer
source ~/.venvs/geographer/bin/activate   # Windows: ~/.venvs/geographer/Scripts/activate
pip install torch --index-url https://download.pytorch.org/whl/cu128
pip install -r pipeline/requirements.txt -r pipeline/requirements-dev.txt
echo "MAPILLARY_TOKEN=MLY|..." > pipeline/.env
```

Run commands from `pipeline/`:

```sh
python -m geographer_pipeline index         # start points for every country in areas.yaml
python -m geographer_pipeline index IN FR   # or just some of them
python -m geographer_pipeline preview saulieu  # see what its photos show, before detecting
python -m geographer_pipeline detect saulieu   # find objects in an analysis area
python -m geographer_pipeline detect saulieu --only kerb   # add one new category to a finished area
python -m geographer_pipeline match saulieu    # match its objects, and each photo's ground, to clues
python -m geographer_pipeline outline saulieu  # find where in each photo its scene clues are
python -m geographer_pipeline export saulieu   # write its shards for the site
python -m geographer_pipeline run saulieu      # detect, match, outline and export in one go
python -m geographer_pipeline status           # photos, objects and matches per area
python -m geographer_pipeline drop-dark suzdal  # forget an area's night drives and their shards
python -m geographer_pipeline sheet us-chevron-black-on-yellow   # every object matched to a clue, in data/debug/
python -m geographer_pipeline debug 123 456    # draw detections into data/debug/
python -m geographer_pipeline reference fr-bollard-white-black-band 123 d1   # crop -> reference photo
python -m geographer_pipeline reference us-road-line-yellow-centre 123      # a scene clue: the photo's ground
python -m geographer_pipeline eval             # test matching on reference photos and labels
python -m geographer_pipeline eval --sweep     # ...and try other thresholds, weights and the trained classifiers
python -m geographer_pipeline eval --model ViT-L-14 dfn2b_s39b   # ...with another CLIP model
pytest && ruff check . && ruff format --check .
```

Analysis areas are listed under `analysis:` in `pipeline/areas.yaml`. `detect` keeps everything it
downloads and finds in `data/` (ignored by git), so a second run only does what's missing; add
`--redo` to run the detectors again after changing prompts or thresholds. The first
run also downloads the OWLv2 model weights from Hugging Face.

### Reviewing matches

The review page checks the matcher's answers, least sure first. It needs two local servers:

```sh
python -m geographer_pipeline curate   # in pipeline/: the review server, on 127.0.0.1:8765
npm run dev                            # in web/: then open http://localhost:5173/curate
```

Each object can be confirmed, given another clue, rejected as a false detection, marked as a variant
no clue covers yet, or saved as a clue's reference photo. Verdicts are appended to
`content/labels/<area>.jsonl`; the next `export` turns them into "checked by hand" on the site. The
page only exists in development builds.

### Deploying

The site deploys to Vercel with `web/` as the project's root directory. `web/vercel.json` serves
`index.html` for every page route, while files under `/data/` return a real 404 when missing.

## Licences

Code is MIT licensed. Everything under `content/` is CC-BY-SA 4.0.
