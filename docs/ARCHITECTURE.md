# Architecture

Geographer has four parts. Heavy work happens offline on a developer machine; the deployed site is
static and only reads precomputed JSON.

| Part        | Language          | Runs                | Job                                                |
| ----------- | ----------------- | ------------------- | -------------------------------------------------- |
| `pipeline/` | Python            | locally, with a GPU | fetch imagery, detect objects, match clues, export |
| `web/`      | TypeScript, React | in the browser      | viewer, outlines, hover cards, clue library        |
| `content/`  | YAML, JPEG        | n/a                 | the clue database and reference crops              |
| curation    | Python + React    | locally only        | review matches, confirm labels, add references     |

## Data flow

```
content/clues/**.yaml ──validate, build──▶ web/public/data/clues.json

Mapillary coverage tiles ──▶ image ids per area
Mapillary Graph API ──▶ image metadata, thumbnails, Mapillary detections
        │
        ▼
data/cache.sqlite ──▶ detect ──▶ crop ──▶ embed (CLIP) ──▶ match ──▶ outline ──▶ export
                                                                              │
                     web/public/data/images/<CC>/<sequence>.json ◀────────────┘
                     web/public/data/index/<CC>.json

curation ──▶ content/labels/*.jsonl, content/refs/ ──▶ pipeline rerun
```

Each pipeline stage reads from and writes to the SQLite cache, so stages can be rerun on their own
and an interrupted run resumes where it stopped.

## Key decisions

**Two ways to use it.** Exploring is the learning tool: full screen, outlines on, no score. The
test is the check on what you've learnt: five rounds drawn from every country's start points
(country first, so each country is equally likely), outlines hidden, a guess on a world map
scored as `5000 × e^(−km / 2000)`. The answer is where the round's first photo was taken, so
walking away doesn't move it. After each guess the photo's analysis, if it has one, shows what
could have given the place away. Past totals stay in the browser's local storage; there are no
accounts.

**Matching is visual.** A detected object is compared with every clue in its category, from every
country. Location is never used to pick or filter candidates. Afterwards, the image's reverse-geocoded
country and region are compared with the winning clue's regions, which sets `consistent` and drives
the look-alike warning.

**Abstain rather than guess.** When the top confidence is low, or the top two are close, the object
is shown as unknown in its category.

**How a match is scored.** Each candidate clue gets `weight * visual + (1 - weight) * text`: the best
CLIP similarity between the crop and the clue's reference photos, and the similarity between the crop
and the clue's description. A softmax turns the scores into confidences. "None of these" is always a
candidate: its visual score is a fixed floor (what an unrelated object typically scores against a
reference, about 0.70 on Burgundy crops) and its text score is the best of the category's
`negatives`. A clue without reference photos gets the same floor, so it can only win on its
description, which on small crops is weak. In practice a clue needs reference photos to be named.
All the numbers live in `pipeline/matching.yaml`; `eval` reports how a change does.

**Classifiers where labels are plentiful.** Once a category has enough hand labels, a logistic
regression on the CLIP vectors can replace the reference photos for it. `eval --sweep` trains one per
category without each object's drive and compares it with the references; `probes` in
`matching.yaml` lists the categories where it won (kerbs and sign backs, at 0.9). It learns from the
"none of these" labels too, so labelling a look-alike teaches it directly.

**Scene clues are matched on the ground.** Road lines, and later soil and vegetation, belong to
the whole photo rather than one object. During `match`, the lower 45% of every analysed photo (the
road and its verges, without the sky) is scored against each scene category's clues exactly like
an object crop, with the same abstain rules, and the winner is stored per photo. The site lists
them under "Notice here". A scene clue's reference photos are the same strip of other photos.

**Scene clues are outlined with Mapillary's lines.** Matching the ground says a road has a yellow
centre line, not where it is. Mapillary traces the painted lines in many photos, so `outline` asks
for them and picks the one the clue is about: each clue file says which kinds of line it means and
whether to take the yellowest, the rightmost or the largest. If that is only a scrap of a line,
nothing is outlined.

**Two detectors.** Mapillary's own detections cover classes such as utility poles and street lights.
OWLv2, an open-vocabulary detector, covers objects Mapillary has no class for, such as bollards.
Overlapping boxes (IoU above 0.5) are merged, keeping the Mapillary polygon.

**Decoy prompts.** OWLv2 labels each box with the prompt it matches best. Generic prompts such as
"a roadside bollard" mostly found sign posts, so the detector also asks for "a traffic sign on a
pole" and "a street name sign" and drops the boxes those win. A category can add decoys of its
own: kerbs are only found at a low score, where painted road lines would win without decoys for
them. Prompts and thresholds in `content/categories.yaml` are checked against real imagery with
`detect --redo` and `debug`, and `detect --only <category>` adds a new category to finished areas.

**Some objects are only worth showing as clues.** An unknown bollard still tells the user where
to look, but an unknown kerb is just a kerb. Categories with `hide_unknown` leave out the objects
that match no clue when the shards are written.

**Runs of images, not a scatter.** An analysis area takes runs of up to 40 consecutive images
from a few sequences, so walking along a road in the viewer keeps finding analysed images. Analysed
images with something found in them become the site's start points. Panoramas are skipped for now:
crops from them are distorted.

**Hand-checked data wins.** Exporting an area rewrites its shards, except for images that have a
detection labelled or verified by hand; those entries are kept as they are.

**Labels are the record of what people checked.** The review page appends verdicts to
`content/labels/<area>.jsonl`, one JSON line each, latest wins. Each label stores the detection's
box, so if detection is rerun and ids shift, a label that no longer sits on the same object is
ignored rather than applied to the wrong one. Export rebuilds every shard from the cache plus the
labels; only hand-drawn (`manual`) entries are kept as they are. The review server listens on
127.0.0.1 only, and the `/curate` route is left out of production builds.

**Coverage through vector tiles.** The Graph API's bounding-box image search only accepts areas
smaller than 0.01°, so the pipeline lists images in an area through Mapillary's coverage tiles at
zoom 14 and then fetches metadata per image.

**Fits a 4 GB GPU.** Models run in fp16 with small batches, one model loaded at a time.

**Static hosting.** The site is deployed to Vercel from Git. Data files are generated locally and
committed separately from code.

## Conventions

- Shape coordinates are normalised to 0–1 with the origin at the top-left of the image. MapillaryJS
  calls these basic coordinates. Rectangles are `[x0, y0, x1, y1]`; polygons are lists of `[x, y]`.
- Country codes are ISO 3166-1 alpha-2, upper case.
- Clue ids are kebab-case and start with a lower-case country code, for example `in-bollard-...`.

## Attribution

Mapillary imagery is CC-BY-SA 4.0. Wherever an image or crop appears, the site shows the creator,
the licence, the Mapillary logo and a link back to the image on Mapillary.
