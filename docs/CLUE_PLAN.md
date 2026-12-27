# Clue plan

What to add to the clue database next, and exactly how. Built from a research pass over the public guides (Plonk It,
Geometas, GeoCoach, Signlore, GeoTips, LearnableMeta and others) checked against official road standards (France's
IISR, India's IRC codes, the US MUTCD, Brazil's CONTRAN and DNIT manuals, Russia's GOST). Facts only: every clue below
is written in our own words, and the guide goes in `sources` as "Learn more".

The library started with four clues. The fixes below and the clues marked done in the backlog are now in.

**Found on the way:** the four Burgundy reference photos of the old "J6" clue show the round post with a grey collar,
not the J6. They now belong to `fr-bollard-grey-collar`, and `fr-bollard-white-black-band` is the real J6, with no
photo yet. Burgundy's country roads are lined with the grey-collar post, with red-band J3 posts at junctions.

## Rules for every new clue

1. **Confidence decides status.** A clue backed by an official standard, or by two independent guides, may go in as
   `draft` straight away. A clue from one guide only stays out of `clues.json` until a Mapillary crop confirms it;
   record it in this file instead.
2. **No clue becomes `reviewed` without a reference crop from the real place.** Find it with an analysis area inside the clue's region,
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
6. `chevron` is in. Add `guardrail` and `road-line` once the object clues for two countries are in.
7. Keep this file current: tick clues off as they ship, and move dropped ones to "Not doing".

## What the first areas taught

- **Poles can't be matched by reference photos yet.** With photos of both, about 90% of poles in Feira de Santana
  and in Burgundy sat closer to the French concrete pole than to Brazil's ladder pole: CLIP sees two grey concrete
  poles. Pole clues stay text-only until the per-category probe (M6) is trained on labelled crops.
- **"None of these" needs photos, not only words.** Burgundy's plain grey sign backs matched Brazil's black backs at
  up to 0.99 confidence until the sign-back category got five grey backs as `negative_refs`. Do the same whenever a
  common non-clue keeps winning.
- **Pick roads, not towns.** Berdsk (near Novosibirsk) had 600 recent photos, but from three city drives with no
  roadside posts, so it was dropped. Check what a sequence shows, not only how many photos it has.
- **Look at the picked sequences before detecting.** All 200 photos picked around Lamballe were dashcam runs on
  the N12 dual carriageway, with no country-road furniture at all. A town's bypass can hold most of its photos. The
  Brittany area moved to Quintin, where a sample of the picked sequences showed country lanes and a town centre.
- **Old photos find few sign backs.** Quintin's photos are mostly from 2015, and Mapillary's detector found only five
  sign backs there, all plain grey. The green-back drafts stay parked until a Breton area with newer photos, or
  Saint-Omer, shows them.
- **Thrissur had no milestones, and no holed poles among the crops checked.** OWLv2's "milestones" were rocks, a
  cabinet and a gas-pipeline marker, and the larger poles are dark concrete or metal with crossarms, which no clue covers.
  (An earlier note here said a dark Indian sign back matched Brazil's. It was the purple arms of a shop sign.)
- **A test photo must not help its own answer.** The first sweep (2026-12-06) was too kind: five labelled sign backs
  were also the matcher's look-alike photos, and references stayed in while the next frame of the same drive was
  tested. `eval` now skips the first and holds out the whole drive for the second.
- **The threshold is 0.9.** Over 91 test objects (2026-12-07), 0.75 gave 41 right, 4 wrong and 46 missed; 0.9 gave 41
  right, 1 wrong and 49 missed. The margin made no difference at either.
- **The matcher rarely recognises a clue in a new place.** With an object's own drive held out, about half the test
  objects are missed. Most matches on the site are the reference photos, their neighbours, or labels made by hand.
  Photos of each clue from more drives come first; Brazil's black sign backs (four drives, still mostly missed) are
  the first candidate for the trained probe, with 27 checked examples.
- The sign-back probe now has 288 examples. With whole drives held out it gets 165 right and 4 wrong at a
  threshold of 0.9, where the reference photos get 139 right and none wrong. It stays off until more drives
  remove those errors.
- A dark, blocky reference photo matches every other dark, blocky photo. One such photo of a striped pole
  caused about 30 wrong matches around Redding, so check a new reference's matches before exporting.
- The lanes around Vézelay (picked with `near: chevron`) gave the first close French chevrons, and 45 white
  posts from a new drive, both grey-collar and red-band ones.
- India's first reference came from Nagpur (2026-12-10): a yellow-topped NH-353D milestone, from sharp 2020 and 2026
  phone drives. The drives around Ramanagara, on the NH48, around Mysuru and in Pune are blurry dashcam or city
  footage with no painted bases or milestones (Pune came back for its kerbs, below); look at `preview` before
  detecting another Indian area. Nagpur's
  16 curve chevrons are the same black-on-yellow design as the American ones, which the clue already lists for India.
- **ViT-L/14 beats ViT-B/16** (2026-12-10, `eval --sweep --model ViT-L-14 dfn2b_s39b`, whole drives held out, 475
  objects, a correct "no clue" counting as right): 193 right and 2 wrong against 184 and 3. At weight 0.65 it got 191
  right and none wrong, so the matcher now uses it. `none_visual` (0.70) was measured with ViT-B/16 and is worth
  measuring again.
- **The sign-back classifier still loses on mistakes:** at 0.9 it names 181 of 315 with 2 wrong, against 142 and
  none for the references. More drives from new creators are the next step, not a lower threshold.
- **Road lines are the first scene clue.** Brazil's divided highways around Feira have white lane lines, since
  yellow only separates opposite directions; the yellow clue is therefore seen on two-way roads, not on every
  Brazilian photo. French roads show both the all-white and the dashed-edge clue, which are look-alikes.
- **Scene clues needed their own "none of these" floor**, since any road's ground looks fairly like another's. Photo
  choice mattered as much: one all-white example really had a dashed edge, one had no centre line, and one American
  example was a freeway with a yellow edge line, which named freeways with no yellow in view. With those replaced,
  photos from twice as many drives, and six "none of these" photos, 137 finds had about 4 wrong.
- **Road lines don't travel yet.** Almost every find is from a drive that gave a reference photo. With their drive held
  out, 16 of 25 photos are left unnamed and none is wrong. Reference photos from more drives are what helps.
- **Red Russian chevrons** were found near Sergiev Posad (Moscow oblast) by picking roads past mapped g5 signs.
  Around Vladimir only one turned up. Vitória da Conquista gave 24 more black sign backs, all from one creator.
- **India's black and yellow kerbs are its most common clue** (2026-12-12). The detector finds them with the prompt
  "a black and yellow striped kerb" at a score of only 0.2-0.35, and at that level painted road lines win unless
  decoy prompts for road lines take them. With eight photos from Nagpur and Pune, 148 of 183 labelled kerbs on other
  drives were named and none wrongly. They are hidden on the site unless a clue names them (`hide_unknown`).
- **New prompts for missing clues found nothing** (2026-12-12): over 210 photos from Russia, Brazil, India and
  California, prompts for blue kilometre plates, striped posts, black-topped posts, reflector posts and green mile
  markers found shop signs, hazard boards and warning signs. Those clues are missing because the areas don't
  have them, so the next step is areas, not prompts.
- **Areas picked with `near: chevron` in mountains are the richest.** The Jura gave the first J6 black-band and J1 bis
  red-head posts (four drives) and 25 blue chevrons; the Cantal a second J6 drive; Auburn, California, about 40
  poles with yellow stripes and nine chevrons. With them, 16 of 82 held-out poles are named, against 4 before.
- **Walks crowd out roads.** Around Briançon most picked runs were hikes until `drives_only: true` left them out. Run
  `preview` on a box before adding it.
- **Areas tried and not published**, because nothing in them is a clue we have:
  - Stavropol, north of the city (41.95 to 42.10, 45.12 to 45.25): 200 photos, no roadside posts.
  - Mysuru, Karnataka (76.55 to 76.75, 12.25 to 12.40): fisheye dashcam drives from 2015 and 2016. Its "milestones"
    were rocks and white parapet blocks. It did show black chevrons on yellow-orange plates with Kannada text
    below, a possible Indian chevron clue and a look-alike of the American one.
  - Wardha, Maharashtra (78.50 to 78.95, 20.65 to 21.00): sharp 2026 drives, but at dusk, at night or on a motorway.
  - Wardha's and Mysuru's kerbs (above) are night shots or boxes the size of the whole photo.
  - Goa, around Mapusa and Panaji (73.85 to 74.10, 15.35 to 15.60): no painted kerbs, a plain white milestone. Its
    poles carry yellow, black and white bands halfway up, which no source describes yet.
  - Briançon, north (6.45 to 6.62, 44.95 to 45.05): 81 sign backs, the ones checked plain grey, and no red-headed
    posts. The winter drive shows tall black and white snow poles, a possible new clue once a source describes them.
- **Suzdal gave the first Russian post** (slanted black band), from a sharp 2017 drive along the P-132.
- **Kaluga gave a second drive of red chevrons** and light poles with black and white slanted stripes along a
  highway with guardrails. The traffic rules (Appendix 2) define black and white vertical marking for supports and
  posts that are a danger to traffic, but name no lamp posts, and Sergiev Posad's poles are plain. Not a clue yet.
- **Faded black and white kerbs pass for India's black and yellow ones.** A median in Thrissur, worn grey, was named
  as the yellow kerb at 0.9 and above on 8 of its crops; five of them are now "none of these" photos.
- **Krishnagiri (NH44, Tamil Nadu)** gave black chevrons on yellow from two more drives. Its kerbs and medians are
  black and white, so India's yellow ones aren't everywhere, and its one milestone is plain grey with stripes.
- **Pokrov (M7)** gave no clue: motorway with guardrails, and its red chevrons stand on temporary barriers. Its light
  poles have the same black and white stripes as Kaluga's, on a second highway.
- **Kerbs outside India:** the kerb prompt run over Suzdal, Sergiev Posad, Conquista, Redding and Feira found 39
  boxes, all road lines but one: a black and yellow kerb on a median in Feira de Santana. Brazil is a look-alike to
  describe once a source covers it. Alwar (Rajasthan) gave black chevrons on yellow and no kerbs.
- **Tula's kerb finds were yellow and white zebra crossings**, a pattern the research notes give to Kazakhstan.
  Its black and white kerbs only showed inside wide boxes. Both are labelled, which teaches the kerb classifier.
- **Labels now pay off twice** (2026-12-12). With enough of them, the kerb and sign-back classifiers beat the
  reference photos on unseen drives, so labelling a look-alike as "none of these" teaches them directly. Over 1,056
  labelled objects with their drive held out, matching on reference photos names 624 rightly and 4 wrongly.
- **Road lines need their own weight.** Moving objects to weight 0.5 halved the scene finds, which the sheets had
  shown right, so scenes keep 0.65 (`scene_weight`).
- **Small chevrons hid under their outline colour**: cyan on France's blue panels. Chevrons are outlined in green now.
- **The Vercors** gave a yellow-topped D 518 marker and a red-band post from new drives. Its sign backs are painted
  a dull green-grey, a possible regional clue once a source describes it.
- **Coverage checked on 2026-12-05** (non-panorama photos in a 0.1° box around each town): Feira de Santana 13,000;
  Recife 138,000; Curitiba 374,000; Ramanagara 8,600; Thrissur 27,000; Anand 2,600 (2016 only); Patna 1,700;
  Redding 31,000; Bend 290,000; Provo 121,000; Santa Fe 24,000; Stillwater 6,200; Lamballe 18,000; Saint-Omer 4,600;
  Briançon 20,000; Stavropol 8,500 (2017-2018); Omsk 93.

## Backlog by country

Clues marked "(added)" are in the library as drafts. Confidence: **H** means an official standard or several guides agree, **M** means one good guide, and **L** means
one weak source. Ids follow `<cc>-<category>-<looks>`. Strength is given as only, typical or also-seen.

### France

| Id | Category | Looks | Regions · strength | Conf. | Source |
|---|---|---|---|---|---|
| fr-bollard-red-band (added) | bollard | Round white post with a low pointed head and a wide red reflective band just below it | FR · typical | H | Legifrance art. 6-1, Signlore |
| fr-bollard-grey-collar (added) | bollard | White cylinder with a silver-grey reflective collar near the top, sometimes bracketed to a guardrail | FR · typical | M | Legifrance, Geometas |
| fr-bollard-red-head (added) | bollard | White cylinder with a red top section | FR, snowy mountain roads · typical | H | Legifrance |
| fr-bollard-red-slanted-bands (added) | bollard | White post with one to three slanted red bands | FR · typical | H | Legifrance |
| fr-kilometre-marker-red-top (added) | kilometre-marker | White marker block with a rounded red top showing a white road number | FR · typical | H | ornikar, fr.wikipedia |
| fr-utility-pole-blue-label (added) | utility-pole | Wooden pole with a bevelled top and a small blue numbered label | FR · typical | H | Orange engineering rules |
| fr-utility-pole-concrete-ladder (added) | utility-pole | Concrete pole with recessed rungs on its faces, no see-through holes | FR · also-seen | M | Geometas, GeoCoach |
| fr-sign-back-dark-green | sign-back | Dark green sign back on a dark green post | Brittany, Ile-de-France · typical | M | Plonk It |
| fr-sign-back-grey-green | sign-back | Greyish-green sign back on a darker green post | Brittany, Aquitaine · typical | M | Plonk It |
| fr-sign-back-pale-green | sign-back | Pale, almost turquoise sign back on a dark green post | Nord-Pas-de-Calais · typical | M | Plonk It |
| fr-sign-back-brown | sign-back | Brown sign back on a square brown post | Ile-de-France (Seine-et-Marne) · typical | M | Plonk It |
| fr-chevron-white-on-blue | chevron | White chevrons on a blue panel, usually three | FR · typical | H | Legifrance, driving code |

Look-alikes to put in `tell_apart`:
- **Posts:** Switzerland has a horizontal band, Spain a wedge with a yellow-orange reflector, Italy a black head with
  a red reflector, Luxembourg a wedge with a grey reflector, and Senegal's red-band post adds a thin grey stripe.
- **Chevrons:** Spain uses white on blue with two or four chevrons.
- **Poles:** red-roofed RTE posts and yellow-roofed gas posts are not snow posts.

Areas to add, each a box about 0.12° wide on the country roads outside the town (check coverage with `index` first):
- Quintin (Brittany, -2.96 to -2.86, 48.36 to 48.46; added): J3 posts, but only grey sign backs so far.
- Saint-Omer (Nord-Pas-de-Calais, around 2.25, 50.75): pale-green backs.
- Provins (Ile-de-France, around 3.30, 48.56): brown posts.
- Briançon (Provence-Alpes-Cote d'Azur): tried to the north without luck (see above); try the Lautaret road for
  red-head posts and chevrons.
- The existing saulieu and arnay areas: J3 posts and red-topped markers. Re-run `match` there once the clues exist.

### India

| Id | Category | Looks | Regions · strength | Conf. | Source |
|---|---|---|---|---|---|
| in-milestone-white-top (added) | kilometre-marker | Short white roadside stone with a white rounded top | IN · also-seen | M | IRC:8 (reproduced) |
| in-milestone-orange-top (added) | kilometre-marker | Short white roadside stone with an orange rounded top | IN · typical | M | IRC SP:20 |
| in-bollard-black-white-bands (added) | bollard | Short round post with alternating black and white bands | IN · typical | H | IRC:79-2019 |
| in-bollard-yellow-median (added) | bollard | Black U-shaped flexible post with yellow reflective panels on a median | IN · typical | H | IRC:79-2019 |
| in-utility-pole-black-white-base (added) | utility-pole | Pole with black and white bands around its lower part | IN · typical | H | IRC:35-2015 |
| in-utility-pole-thin-yellow-stripes | utility-pole | Pole with five or more thin black and yellow stripes at the base | NCT · typical | M | Plonk It |
| in-utility-pole-thick-yellow-stripes | utility-pole | Pole with four thick black and yellow stripes at the base | Bihar · typical | M | Plonk It, LearnableMeta |
| in-utility-pole-concrete-trident | utility-pole | Concrete pole whose top splits into three prongs, an insulator on the middle tip | Karnataka · typical | M | Plonk It, LearnableMeta |
| in-utility-pole-metal-holes | utility-pole | Metal pole with a row of holes along it | Kerala · typical | M | Plonk It |
| in-utility-pole-concrete-holes | utility-pole | Concrete pole with holes along its length | Gujarat · typical | M | Plonk It, geopinning |
| in-utility-pole-two-sections | utility-pole | Pole made of two stacked sections of different width | Andhra Pradesh, Telangana · typical | M | LearnableMeta, geopinning |
| in-utility-pole-inverted-triangle | utility-pole | Pole with a closed inverted triangle fitting just below the top | Maharashtra, Chhattisgarh · typical | M | Plonk It |
| in-utility-pole-short-over-long-bar | utility-pole | Pole with a short crossbar above a longer one | Goa · typical | M | Plonk It |
| in-utility-pole-twin-bars-braced | utility-pole | Two crossbars joined by thin verticals, the lower one braced | West Bengal · typical | M | Plonk It |
| in-kerb-black-yellow (added) | kerb | Kerb or median edge painted in alternating black and yellow blocks | IN · typical | M | GeoGuide |
| in-sign-back-striped-post (added) | sign-back | Grey sign back on a post with black and white bands, black at the bottom | IN · also-seen | H | IRC:67-2012 |

Look-alikes:
- **Posts:** Nepal's striped concrete bollards with a red top, Bangladesh's red and white bollards, and Sri Lanka's
  short stones with a black base and white top.
- **Poles:** Sri Lanka's holes are only in the lower half of the pole.
- **Sign posts:** striped posts are also used in Bangladesh, Nepal, Sri Lanka and Malaysia.

Areas:
- Mysuru road out of Bengaluru (Karnataka, around 76.75, 12.45): tridents and milestones.
- Thrissur (Kerala, around 76.21, 10.52; added): no holed poles in town. Try the rural roads east of it next.
- Anand (Gujarat, around 72.95, 22.56): concrete holed poles.
- Patna outskirts (Bihar, around 85.10, 25.58): thick stripes.
- The Delhi area already listed (NCT).

### United States

| Id | Category | Looks | Regions · strength | Conf. | Source |
|---|---|---|---|---|---|
| us-kilometre-marker-green-mile | kilometre-marker | Tall narrow green plate with a white border, "MILE" over stacked digits | US · typical | H | MUTCD 2H |
| us-kilometre-marker-postmile | kilometre-marker | Small white paddle with black text: route, county letters and a number | California · typical | M | Wikipedia (Caltrans postmiles) |
| us-utility-pole-yellow-stripes | utility-pole | Wooden pole with three thin yellow stripes near the base | California · typical | H | Plonk It, Notable Poles doc |
| us-utility-pole-yellow-plates | utility-pole | Wooden pole with thick yellow lettered metal plates | Oregon, Idaho, Utah, Wyoming · typical | M | Plonk It |
| us-utility-pole-orange-diamond | utility-pole | Small white plate with an orange rectangle and diamond on a pole | Wisconsin, Michigan (Upper Peninsula) · typical | M | Plonk It |
| us-bollard-square-over-black | bollard | Post with a white square reflector above a black rectangle | Utah · typical | M | Plonk It |
| us-bollard-three-circles | bollard | Post with three round reflectors | New Mexico · typical | M | Plonk It |
| us-bollard-long-rectangle | bollard | Post with a very tall narrow rectangular reflector | Oregon · typical | M | Plonk It |
| us-bollard-washington | bollard | White or brown post, a white rectangle in front and two small squares on the back | Washington · typical | H | Plonk It, dingyiyi |
| us-sign-back-reference-plate | sign-back | Green plate with three rows of numbers on a stop-sign back | Oklahoma · typical | H | Plonk It |
| us-sign-back-post-bands | sign-back | Reflective yellow or red band wrapped round a sign post | Texas · typical | H | Plonk It |
| us-guardrail-box-beam | guardrail | Square-section steel rail on square posts | New York, Wyoming · typical | H | Plonk It |
| us-chevron-black-on-yellow | chevron | Black chevron on a yellow vertical rectangle, no border | US · typical | H | MUTCD 2C |

Card text, not clues:
- **Delineator bolt counts:** diamonds have one bolt in Montana and two in South Dakota; squares one in Arizona and
  one or two in Idaho.
- **Reference plates:** in Vermont the second row starts with 0, and in New York with the DOT region number.

Areas (near the edge of town, where poles and delineators show):
- Redding (California, around -122.39, 40.59).
- Bend (Oregon, around -121.31, 44.06).
- Provo (Utah, around -111.66, 40.23).
- Santa Fe (New Mexico, around -105.94, 35.69).
- Stillwater (Oklahoma, around -97.06, 36.12).
- Albany (New York, around -73.75, 42.65).

### Brazil

| Id | Category | Looks | Regions · strength | Conf. | Source |
|---|---|---|---|---|---|
| br-utility-pole-concrete-ladder (added) | utility-pole | Flat concrete pole with long vertical slots and rungs in its lower part | BR · typical | H | Geometas, MetaSpotter, GeoTips |
| br-sign-back-black (added) | sign-back | Matte black sign back | BR · typical | H | CONTRAN vol. I |
| br-kilometre-marker-blue-plate (added) | kilometre-marker | Blue rectangular plate with a white inner border, "km" and a number in white | BR · typical | H | CONTRAN vol. III, DNIT |
| br-utility-pole-round-concrete | utility-pole | Smooth round concrete pole | Sao Paulo · typical | M | Plonk It, geo-guide |
| br-utility-pole-yellow-band-letter | utility-pole | Long yellow painted band with a black code starting with a letter | Bahia, Pernambuco · typical | M | Plonk It |
| br-utility-pole-black-paint | utility-pole | Pole with a black painted patch carrying yellow or white text | Parana · typical | M | Plonk It |

Look-alikes:
- **Poles:** Chile's poles have one or two large openings at the base; Argentina's are A-shaped.
- **Sign backs:** Colombia's carry a grey cross pattern.
- **Blue plates:** Russia's plate has numbers only, with no "km" and no white inner border.

Areas:
- Feira de Santana (Bahia, around -38.97, -12.27). **Done** (`feira`): black sign backs confirmed, with six reference photos.
- Recife outskirts (Pernambuco, around -35.00, -8.05).
- The existing Curitiba (Parana) and Sao Paulo entries, analysed on their edges.

### Russia

| Id | Category | Looks | Regions · strength | Conf. | Source |
|---|---|---|---|---|---|
| ru-bollard-black-cap-red-strip (added) | bollard | White post with a flat black top band and a narrow red reflector just below | RU · also-seen | H | GOST R 50970-2011, Signlore, GeoCoach |
| ru-bollard-slanted-band (added) | bollard | White post with a bevelled top and a black band slanted parallel to it | RU · also-seen | M | GOST R 50970-96, Signlore |
| ru-bollard-flag (added) | bollard | Thin flat white plate fixed to the side of an upright stick | Omsk eastward (Omsk, Novosibirsk, Kemerovo, Irkutsk, Primorskiy and others) · only | M | Plonk It, GeoCoach |
| ru-kilometre-marker-blue-plate (added) | kilometre-marker | Small blue rectangular plate with white numerals only | RU · typical | H | GOST R 52290-2004 |
| ru-sign-back-black-post-base | sign-back | Sign on a white post whose lower part is painted black | Stavropol'skiy, Chechnya, Dagestan · typical | M | Plonk It |
| ru-chevron-white-on-red | chevron | White arrows on a red sign | RU · also-seen | M | Plonk It (Ukraine, Kazakhstan) |

Look-alikes:
- **Posts:** Ukraine's post has a slanted band with a wide red rectangle. The Baltic states' slanted posts have white,
  orange or yellow reflectors.
- **Poles:** Kazakhstan paints colour bands on its poles.
- **Chevrons:** Kazakhstan uses yellow and black.

Areas:
- Novosibirsk outskirts (around 82.80, 54.95): flag posts. Previewed 2026-12-12: mostly through bus windows.
- Omsk outskirts (around 73.30, 54.95): flag posts. Previewed 2026-12-12: dashboard and winter shots.
- Suzdal (Vladimir, 40.35 to 40.55, 56.35 to 56.50; added): slanted-band posts.
- Stavropol (around 41.97, 45.04): black-based posts. None north of the city; try another side.
- The existing Kazan entry, on its edges, for the standard post.

## Not doing yet

- **Russian pole clues** (Tatarstan yellow plates, extended insulator bars) and the "German-style" bollard: Plonk It's
  current page dropped them, and nothing else describes them.
- **Brazilian insulators and lamp arms:** single source, and too small for crops.
- **Street lights** in all five countries: no usable source. Revisit when a guide covers them.
- **Indian chevrons:** sources disagree on the colours (black on yellow, or yellow on black).
- **US Florida concrete poles and Southwest metal poles:** utility press only.
- **French sign-back colours** (dark green, greyish green, pale green, brown): written as drafts but kept out of the
  library until Saint-Omer, Provins or a Breton area with newer photos shows them; they are single-source.
  Quintin (2015 photos) showed only grey backs.
