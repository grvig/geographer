# Clue plan

What to add to the clue database next, and exactly how. Built from a research pass over the public guides (Plonk It,
Geometas, GeoCoach, Signlore, GeoTips, LearnableMeta and others) checked against official road standards (France's
IISR, India's IRC codes, the US MUTCD, Brazil's CONTRAN and DNIT manuals, Russia's GOST). Facts only: every clue below
is written in our own words, and the guide goes in `sources` as "Learn more".

Today the library has four clues: the French J6 post, the French D-road marker and the Indian NH and SH milestones.

## Rules for every new clue

1. **Confidence decides status.** A clue backed by an official standard, or by two independent guides, may go in as
   `draft` straight away. A clue from one guide only stays out of `clues.json` until a Mapillary crop confirms it;
   record it in this file instead.
2. **No clue without a reference crop from the real place.** Find it with an analysis area inside the clue's region,
   run `detect`, then `reference <clue> <image> <dN>` from the curation queue.
3. **Region names are the geocoder's.** `content validate` rejects anything else. Spellings that differ from everyday
   use:
   - India: Delhi is `NCT`, plus `Odisha`, `Uttarakhand`, `Telangana`, `Pondicherry`, and Jammu and Kashmir is `Kashmir`.
   - Brazil: `Federal District`. States are written without accents (`Sao Paulo`, `Parana`, `Goias`, `Ceara`).
   - Russia: `Moscow` (the city), `Moskovskaya` (the oblast), `St.-Petersburg`, `Leningrad`, `Tyva`,
     `Transbaikal Territory`, `Primorskiy`, `Krasnodarskiy`, `Stavropol'skiy`, `Komi Republic`, `Mariy-El`.
   - France: pre-2016 regions, such as `Bourgogne`, `Brittany`, `Lower Normandy`, `Rhone-Alpes`.
   - Michigan's Upper Peninsula is `admin1: Michigan` with `area: Upper Peninsula`.
4. **`visual.description` describes looks only.** It feeds CLIP text matching, so it names shape, colours, bands and
   reflectors, never the country.
5. **Details too small for a crop go in the card text, not into separate clues.** These are bolt counts on US
   delineators, insulator shapes on Brazilian poles, and the text on markers.
6. **Negative clues go in `lookalikes` and `tell_apart`, not in new clues.** Examples: painted pole bands mean
   Kazakhstan, and see-through holes in concrete poles mean Poland.

## Fixes to the existing clues

- `fr-bollard-white-black-band`
  - It is the official J6 post. Description: "a white post with a triangular section and sloped top; a black band
    slanted toward the road holds one white rectangular reflector".
  - Signifies: J6 posts are being removed route by route, so the round J3 junction post is now often the commoner sight.
  - Add Legifrance (article 6-1 of the signing instruction) as a source.
  - Add look-alikes for the new J3 and J1 clues, plus a `tell_apart` mentioning Switzerland's horizontal band and
    Belgium's banded post.
- `fr-kilometre-marker-yellow-top`
  - The département logo line stays: Plonk It confirms logos on markers and sign backs.
  - Add the French driving-code page on markers (ornikar) as a second source.
  - Add a look-alike for the new red-topped N marker.
- `in-milestone-yellow-top` and `in-milestone-green-top` are correct: IRC:8 gives yellow for NH and green for SH.
  - Add IRC:8 as a source to both.
  - Add Western digits with a place name in Hindi or the local script to `tell_apart`, against the French marker.

## Category and detector changes

| Change | Where | Detail |
|---|---|---|
| New category `guardrail` | `content/categories.yaml` | OWLv2 prompts "a metal guardrail beside a road" and "a box beam guardrail". Negatives: "a fence", "a bridge railing". First look at real `/detections` values to see whether Mapillary has a guard-rail class (do not guess the name). |
| New category `chevron` | same | Use Mapillary traffic-sign detections, or the OWLv2 prompt "a curve warning sign with chevron arrows". Its clues are colour pairs (France white on blue, Russia white on red, US black on yellow), which CLIP separates well. |
| New category `road-line` | same, `scene: true` | Whole-image comparison, as planned for M7. Clues: Brazil and US yellow centre lines, France's long-dashed white edge lines, Russia all white. |
| Wider bollard prompts | `bollard` | Add "a white post with a red band near the top" (J3), "a white roadside post with a black top" (Russia), "a black and white striped roadside post" (India), "a roadside reflector post" (US). Move "a white post with a red band" from `negatives` into a J3 clue. Tune each new prompt on one area before keeping it. |
| Sign posts with sign backs | `sign-back` | Crop 40% further down so the post shows. Texas bands, India's stripes, Russia's black-bottomed posts and Minnesota's markers sit on the post. |
| Pole-top crops | `utility-pole` | Add a second crop of the top third of each pole. Indian and Brazilian state clues live in the pole head. |
| Blue plate prompt | `kilometre-marker` | Add "a small blue rectangular kilometre sign" for Brazil and Russia. |

## Order of work

1. Apply the fixes above (one commit).
2. Seed the **High** clues from the backlog below as `draft`, one category per commit. Their sources agree, so they
   can go in before references exist, and their cards say "Draft".
3. Add analysis areas one country at a time. Run `index`, `detect`, `match` and `export`, then curate. Use the areas
   listed per country below, each `limit: 200`.
4. For each area, add reference crops to the clues found there, and move the single-source clues that turn up into
   YAML.
5. Run `eval` after each country. Raise the threshold or add negatives when a look-alike pair gets confused.
6. Add `guardrail`, `chevron` and `road-line` once the object clues for two countries are in.
7. Keep this file current: tick clues off as they ship, and move dropped ones to "Not doing".
