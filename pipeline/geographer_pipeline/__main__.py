"""Command-line entry point: ``python -m geographer_pipeline <command>``."""

import argparse
import sys

from geographer_pipeline import __version__


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="geographer_pipeline",
        description="Fetch Mapillary imagery, detect and match clues, export shards.",
    )
    parser.add_argument(
        "--version", action="version", version=f"%(prog)s {__version__}"
    )
    commands = parser.add_subparsers(dest="command", metavar="<command>")
    index = commands.add_parser("index", help="list start points for each country")
    index.add_argument("countries", nargs="*", help="country codes (default: all)")
    index.add_argument("--tiles-per-area", type=int, default=5)
    index.add_argument("--limit", type=int, default=500, help="start points each")
    index.add_argument("--seed", type=int, default=0)
    detect = commands.add_parser("detect", help="find objects in an analysis area")
    detect.add_argument("area", help="an analysis area name from areas.yaml")
    detect.add_argument("--device", default="cuda", help="cuda or cpu")
    detect.add_argument(
        "--redo", action="store_true", help="detect again in images already done"
    )
    detect.add_argument("--only", help="add one category to images already done")
    preview = commands.add_parser(
        "preview", help="draw the photos an analysis area would use"
    )
    preview.add_argument("area", help="an area name; any name with --bbox")
    preview.add_argument("--bbox", help="a box to try: --bbox=west,south,east,north")
    preview.add_argument(
        "--drives-only", action="store_true", help="with --bbox, leave out walks"
    )
    preview.add_argument(
        "--near", help="with --bbox, only roads past a mapped sign of this category"
    )
    drop_dark = commands.add_parser(
        "drop-dark", help="forget an area's night drives and their shards"
    )
    drop_dark.add_argument("area")
    match = commands.add_parser("match", help="match an area's objects to clues")
    match.add_argument("area", help="an analysis area name from areas.yaml")
    match.add_argument("--device", default="cuda", help="cuda or cpu")
    outline = commands.add_parser(
        "outline", help="find where in each photo its scene clues are"
    )
    outline.add_argument("area", help="an analysis area name from areas.yaml")
    evaluate = commands.add_parser(
        "eval", help="test the matcher on reference photos and curation labels"
    )
    evaluate.add_argument("--device", default="cuda", help="cuda or cpu")
    evaluate.add_argument(
        "--sweep", action="store_true", help="also try other abstain settings"
    )
    evaluate.add_argument(
        "--model",
        nargs=2,
        metavar=("NAME", "PRETRAINED"),
        help="try another open_clip model, e.g. ViT-L-14 dfn2b_s39b",
    )
    run = commands.add_parser(
        "run", help="detect, match, outline and export an analysis area in one go"
    )
    run.add_argument("area", help="an analysis area name from areas.yaml")
    run.add_argument("--device", default="cuda", help="cuda or cpu")
    export = commands.add_parser("export", help="write shards for an analysis area")
    export.add_argument("area", help="an analysis area name from areas.yaml")
    reference = commands.add_parser(
        "reference", help="use a detection crop as a clue's reference photo"
    )
    reference.add_argument("clue", help="clue id, e.g. fr-bollard-white-black-band")
    reference.add_argument("image", help="Mapillary image id")
    reference.add_argument(
        "detection",
        nargs="?",
        help="detection id in that image, e.g. d2; leave out for a scene clue",
    )
    reference.add_argument(
        "--view",
        choices=["top", "bottom"],
        help="keep only this part of the crop, e.g. the foot of a pole",
    )
    curate = commands.add_parser(
        "curate", help="start the local server behind the site's /curate page"
    )
    curate.add_argument("--port", type=int, default=8765)
    commands.add_parser("status", help="list each area's photos, objects and matches")
    sheet = commands.add_parser(
        "sheet", help="draw every object matched to a clue, to check its matches"
    )
    sheet.add_argument("clue")
    debug = commands.add_parser("debug", help="draw cached detections on images")
    debug.add_argument("images", nargs="+", help="Mapillary image ids")
    return parser


def find_area(name: str):
    from geographer_pipeline.areas import load_analysis_areas

    area = load_analysis_areas().get(name)
    if area is None:
        print(f"Unknown area {name}; see the analysis list in pipeline/areas.yaml")
    return area


def run_index(args: argparse.Namespace) -> int:
    from geographer_pipeline.areas import load_countries
    from geographer_pipeline.export.index import INDEX_DIR, build_indexes
    from geographer_pipeline.mapillary.client import MapillaryClient, load_token

    countries = load_countries()
    if args.countries:
        wanted = [code.upper() for code in args.countries]
        countries = [country for country in countries if country.code in wanted]
        if len(countries) != len(wanted):
            print(f"Unknown country code in {wanted}; see pipeline/areas.yaml")
            return 2
    client = MapillaryClient(load_token())
    failed = build_indexes(
        client, countries, INDEX_DIR, args.tiles_per_area, args.limit, args.seed
    )
    if failed:
        return 1
    return 0


def run_detect(args: argparse.Namespace) -> int:
    from geographer_pipeline.cache import connect
    from geographer_pipeline.content.validate import load_categories
    from geographer_pipeline.detect.mapillary import class_map
    from geographer_pipeline.detect.owl import OwlDetector
    from geographer_pipeline.detect.run import detect_area, detect_category
    from geographer_pipeline.mapillary.client import MapillaryClient, load_token

    area = find_area(args.area)
    if area is None:
        return 2
    categories, errors = load_categories()
    if errors:
        print("\n".join(errors))
        return 1
    client = MapillaryClient(load_token())
    classes = class_map(categories)
    if args.only:
        chosen = [entry for entry in categories if entry["id"] == args.only]
        if not chosen:
            print(f"{args.only} is not a category")
            return 2
        owl = None
        if "owl" in chosen[0].get("detector", {}):
            owl = OwlDetector(chosen, args.device)
        with connect() as db:
            total = detect_category(client, db, area, args.only, classes, owl=owl)
        print(f"{area.name}: {total} objects added as {args.only}")
        return 0
    owl = OwlDetector(categories, args.device)
    with connect() as db:
        detect_area(client, db, area, owl, classes, redo=args.redo)
    return 0


def run_preview(args: argparse.Namespace) -> int:
    from geographer_pipeline.areas import AnalysisArea
    from geographer_pipeline.content.validate import load_categories
    from geographer_pipeline.detect.debug import DEBUG_DIR
    from geographer_pipeline.detect.mapillary import class_map
    from geographer_pipeline.detect.preview import preview_area
    from geographer_pipeline.mapillary.client import MapillaryClient, load_token

    if args.bbox:
        bbox = [float(value) for value in args.bbox.split(",")]
        area = AnalysisArea(args.area, "", bbox, 200, args.drives_only, args.near)
    else:
        area = find_area(args.area)
    if area is None:
        return 2
    categories, _ = load_categories()
    client = MapillaryClient(load_token())
    sheet, lines = preview_area(client, area, class_map(categories))
    DEBUG_DIR.mkdir(parents=True, exist_ok=True)
    path = DEBUG_DIR / f"preview-{area.name}.jpg"
    sheet.save(path)
    for line in lines:
        print(line)
    print(f"Wrote {path}")
    return 0


def labelled_examples(db, embedder, candidates: dict, views: dict) -> list:
    from geographer_pipeline.areas import load_analysis_areas
    from geographer_pipeline.curate.labels import load_labels
    from geographer_pipeline.match.examples import label_examples
    from geographer_pipeline.match.run import area_vectors

    examples = []
    for name in load_analysis_areas():
        labels = load_labels(name)
        if labels:
            found = area_vectors(db, name, embedder, views=views)
            examples += label_examples(found, labels, candidates)
    return examples


def run_drop_dark(args: argparse.Namespace) -> int:
    from geographer_pipeline.cache import area_images, connect, forget_sequences
    from geographer_pipeline.detect.brightness import dark_sequences
    from geographer_pipeline.export.shards import SHARD_DIR
    from geographer_pipeline.mapillary.client import MapillaryClient, load_token

    area = find_area(args.area)
    if area is None:
        return 2
    with connect() as db:
        dark = dark_sequences(MapillaryClient(load_token()), area_images(db, area.name))
        count = forget_sequences(db, dark)
    for sequence in dark:
        (SHARD_DIR / area.country / f"{sequence}.json").unlink(missing_ok=True)
    print(f"{area.name}: dropped {count} photos from {len(dark)} night drives")
    return 0


def run_match(args: argparse.Namespace) -> int:
    from geographer_pipeline.cache import connect
    from geographer_pipeline.content.validate import load_categories, load_clues
    from geographer_pipeline.match.clip import ClipEmbedder
    from geographer_pipeline.match.examples import reference_examples
    from geographer_pipeline.match.probe import train_probes
    from geographer_pipeline.match.references import build_candidates
    from geographer_pipeline.match.run import match_area
    from geographer_pipeline.match.settings import load_settings
    from geographer_pipeline.scene.match import match_scenes

    area = find_area(args.area)
    if area is None:
        return 2
    clues, errors = load_clues()
    if errors:
        print("\n".join(errors))
        return 1
    categories, _ = load_categories()
    settings = load_settings()
    embedder = ClipEmbedder(settings.model, settings.pretrained, args.device)
    candidates = build_candidates(categories, clues, embedder)
    by_id = {clue["id"]: clue for clue in clues}
    with connect() as db:
        views = {category["id"]: category.get("views", []) for category in categories}
        examples = reference_examples(candidates)
        examples += labelled_examples(db, embedder, candidates, {})
        total, matched = match_area(
            db,
            area.name,
            embedder,
            candidates,
            by_id,
            settings,
            views=views,
            probes=train_probes(examples, settings),
        )
        scene_ids = [category["id"] for category in categories if category["scene"]]
        scenes = match_scenes(db, area.name, embedder, candidates, scene_ids, settings)
    print(f"{area.name}: {matched} of {total} objects matched to a clue")
    print(f"{area.name}: {scenes} scene clues found")
    return 0


def run_outline(args: argparse.Namespace) -> int:
    from geographer_pipeline.cache import connect
    from geographer_pipeline.content.validate import load_clues
    from geographer_pipeline.mapillary.client import MapillaryClient, load_token
    from geographer_pipeline.scene.outline import outline_scenes

    area = find_area(args.area)
    if area is None:
        return 2
    clues, errors = load_clues()
    if errors:
        print("\n".join(errors))
        return 1
    by_id = {clue["id"]: clue for clue in clues}
    with connect() as db:
        count = outline_scenes(db, area.name, MapillaryClient(load_token()), by_id)
    print(f"{area.name}: {count} scene clues outlined")
    return 0


def run_eval(args: argparse.Namespace) -> int:
    from dataclasses import replace

    from geographer_pipeline.cache import connect
    from geographer_pipeline.content.validate import load_categories, load_clues
    from geographer_pipeline.eval.run import (
        judge,
        probe_sweep,
        report,
        score_examples,
        sweep,
        weight_sweep,
    )
    from geographer_pipeline.match.clip import ClipEmbedder
    from geographer_pipeline.match.examples import reference_examples
    from geographer_pipeline.match.references import build_candidates
    from geographer_pipeline.match.settings import load_settings

    clues, errors = load_clues()
    if errors:
        print("\n".join(errors))
        return 1
    categories, _ = load_categories()
    settings = load_settings()
    if args.model:
        # Crops get embedded with it once; the vectors stay cached under its name.
        settings = replace(settings, model=args.model[0], pretrained=args.model[1])
    embedder = ClipEmbedder(settings.model, settings.pretrained, args.device)
    candidates = build_candidates(categories, clues, embedder)
    views = {category["id"]: category.get("views", []) for category in categories}
    with connect() as db:
        labelled = labelled_examples(db, embedder, candidates, views)
    photos = reference_examples(candidates)
    references = score_examples(photos, candidates, settings)
    samples = score_examples(labelled, candidates, settings)
    print("Reference photos, matched without their own drive:")
    print(report(judge(references, settings)))
    print()
    print("Labelled objects, matched without their own drive:")
    print(report(judge(samples, settings)))
    if args.sweep:
        print()
        print("Other abstain settings, over both:")
        print(sweep(references + samples, settings))
        print()
        print("Other weights and temperatures, over both:")
        print(weight_sweep(photos + labelled, candidates, settings))
        print()
        print("Classifiers trained without the object's drive, over both:")
        print(probe_sweep(photos + labelled))
    return 0


def run_all(args: argparse.Namespace) -> int:
    # The four stages in order; each skips work the cache already has.
    args.redo = False
    for stage in (run_detect, run_match, run_outline, run_export):
        code = stage(args)
        if code != 0:
            return code
    return 0


def run_export(args: argparse.Namespace) -> int:
    from geographer_pipeline.cache import connect
    from geographer_pipeline.content.validate import load_categories, load_clues
    from geographer_pipeline.curate.labels import load_labels
    from geographer_pipeline.export.index import refresh_analysed
    from geographer_pipeline.export.shards import SHARD_DIR, export_area
    from geographer_pipeline.export.sightings import write_sightings

    area = find_area(args.area)
    if area is None:
        return 2
    clues, errors = load_clues()
    if errors:
        print("\n".join(errors))
        return 1
    by_id = {clue["id"]: clue for clue in clues}
    categories, _ = load_categories()
    hidden = {entry["id"] for entry in categories if entry.get("hide_unknown")}
    labels = load_labels(area.name)
    with connect() as db:
        paths = export_area(db, area, labels=labels, clues=by_id, hidden=hidden)
    # Images with something found in them become start points on the site.
    total = refresh_analysed(area.country, SHARD_DIR)
    # Rebuilt from every shard, so clue pages can point to real places.
    write_sightings()
    print(f"{area.name}: {len(paths)} shards, {total} analysed start points")
    return 0


def run_reference(args: argparse.Namespace) -> int:
    from geographer_pipeline.cache import connect
    from geographer_pipeline.content.refs import add_reference

    with connect() as db:
        try:
            file = add_reference(
                db, args.clue, args.image, args.detection, view=args.view
            )
        except ValueError as error:
            print(error)
            return 1
    print(f"Added content/refs/{file}; rerun match to use it")
    return 0


def run_curate(args: argparse.Namespace) -> int:
    import uvicorn

    from geographer_pipeline.curate.server import create_app

    # 127.0.0.1 only: the server writes to content/ and must not be reachable
    # from the network.
    print(f"Curation server on http://127.0.0.1:{args.port}")
    print("Start the site with `npm run dev` in web/ and open /curate")
    uvicorn.run(create_app(), host="127.0.0.1", port=args.port, log_level="warning")
    return 0


def run_status(args: argparse.Namespace) -> int:
    from geographer_pipeline.areas import load_analysis_areas
    from geographer_pipeline.cache import area_counts, connect

    configured = load_analysis_areas()
    with connect() as db:
        counts = area_counts(db)
    print(f"{'area':<18} {'photos':>7} {'detected':>9} {'objects':>8} {'matched':>8}")
    for name in sorted(set(configured) | set(counts)):
        row = counts.get(name, {"photos": 0, "detected": 0, "objects": 0, "matched": 0})
        note = ""
        if name not in configured:
            note = "  (not in areas.yaml)"
        print(
            f"{name:<18} {row['photos']:>7} {row['detected']:>9}"
            f" {row['objects']:>8} {row['matched']:>8}{note}"
        )
    return 0


def run_sheet(args: argparse.Namespace) -> int:
    from geographer_pipeline.cache import connect
    from geographer_pipeline.curate.labels import load_labels
    from geographer_pipeline.curate.sheet import clue_matches, draw_sheet
    from geographer_pipeline.detect.debug import DEBUG_DIR

    with connect() as db:
        rows = clue_matches(db, args.clue)
    labels = {}
    for area in {row["area"] for row in rows}:
        labels.update(load_labels(area))
    DEBUG_DIR.mkdir(parents=True, exist_ok=True)
    path = DEBUG_DIR / f"sheet-{args.clue}.jpg"
    draw_sheet(rows, labels).save(path)
    done = [row for row in rows if (row["image_id"], row["detection_id"]) in labels]
    print(f"{len(rows)} objects, {len(done)} checked by hand: {path}")
    return 0


def run_debug(args: argparse.Namespace) -> int:
    from PIL import Image

    from geographer_pipeline.cache import connect, image_detections
    from geographer_pipeline.content.validate import load_categories
    from geographer_pipeline.detect.debug import DEBUG_DIR, draw_detections
    from geographer_pipeline.mapillary.download import raw_path

    categories, _ = load_categories()
    colours = {category["id"]: category["overlay_colour"] for category in categories}
    DEBUG_DIR.mkdir(parents=True, exist_ok=True)
    missing = 0
    with connect() as db:
        for image_id in args.images:
            if not raw_path(image_id).exists():
                print(f"{image_id}: not downloaded; run detect first")
                missing += 1
                continue
            image = Image.open(raw_path(image_id)).convert("RGB")
            drawn = draw_detections(image, image_detections(db, image_id), colours)
            path = DEBUG_DIR / f"{image_id}.png"
            drawn.save(path)
            print(path)
    if missing:
        return 1
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    if args.command is None:
        parser.print_help()
        return 1
    if args.command == "index":
        return run_index(args)
    if args.command == "detect":
        return run_detect(args)
    if args.command == "sheet":
        return run_sheet(args)
    if args.command == "drop-dark":
        return run_drop_dark(args)
    if args.command == "match":
        return run_match(args)
    if args.command == "outline":
        return run_outline(args)
    if args.command == "eval":
        return run_eval(args)
    if args.command == "export":
        return run_export(args)
    if args.command == "run":
        return run_all(args)
    if args.command == "reference":
        return run_reference(args)
    if args.command == "curate":
        return run_curate(args)
    if args.command == "status":
        return run_status(args)
    if args.command == "preview":
        return run_preview(args)
    if args.command == "debug":
        return run_debug(args)
    return 0


if __name__ == "__main__":
    sys.exit(main())
