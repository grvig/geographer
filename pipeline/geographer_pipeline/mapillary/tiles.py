"""Mapillary's tiles: which ones cover an area, and the images or signs in one."""

import math
from dataclasses import dataclass

import mapbox_vector_tile

# The per-image layer only exists at this zoom level.
ZOOM = 14
# Traffic signs Mapillary has placed on the map from several photos.
SIGN_TILES = "mly_map_feature_traffic_sign"


@dataclass(frozen=True)
class ImagePoint:
    id: str
    lon: float
    lat: float
    is_pano: bool
    captured_at: int
    sequence: str


def tile_xy(lon: float, lat: float, zoom: int = ZOOM) -> tuple[int, int]:
    n = 2**zoom
    x = int((lon + 180) / 360 * n)
    y = int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)
    return x, y


def tiles_for_bbox(bbox: list[float], zoom: int = ZOOM) -> list[tuple[int, int]]:
    west, south, east, north = bbox
    x0, y0 = tile_xy(west, north, zoom)
    x1, y1 = tile_xy(east, south, zoom)
    return [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]


def tile_to_lonlat(
    z: int, x: int, y: int, px: float, py: float, extent: int
) -> tuple[float, float]:
    n = 2**z
    lon = (x + px / extent) / n * 360 - 180
    mercator_y = math.pi * (1 - 2 * (y + py / extent) / n)
    lat = math.degrees(math.atan(math.sinh(mercator_y)))
    return lon, lat


def layer_points(data: bytes, name: str, z: int, x: int, y: int) -> list[tuple]:
    # (lon, lat, properties) for every point in one layer of a tile.
    # The library flips y by default; Mapillary tiles have their origin top-left.
    layers = mapbox_vector_tile.decode(data, default_options={"y_coord_down": True})
    layer = layers.get(name)
    if layer is None:
        return []
    points = []
    for feature in layer["features"]:
        px, py = feature["geometry"]["coordinates"]
        lon, lat = tile_to_lonlat(z, x, y, px, py, layer["extent"])
        points.append((lon, lat, feature["properties"]))
    return points


def sign_points(client, bbox: list[float], values: set[str]) -> list[tuple]:
    """Where the mapped traffic signs with these Mapillary values stand."""
    found = []
    for x, y in tiles_for_bbox(bbox):
        data = client.tile(ZOOM, x, y, SIGN_TILES)
        for lon, lat, properties in layer_points(data, "traffic_sign", ZOOM, x, y):
            if properties["value"] in values:
                found.append((lon, lat))
    return found


def decode_image_points(data: bytes, z: int, x: int, y: int) -> list[ImagePoint]:
    points = []
    for lon, lat, properties in layer_points(data, "image", z, x, y):
        point = ImagePoint(
            id=str(properties["id"]),
            lon=lon,
            lat=lat,
            is_pano=bool(properties.get("is_pano")),
            captured_at=int(properties.get("captured_at", 0)),
            sequence=str(properties.get("sequence_id", "")),
        )
        points.append(point)
    return points
