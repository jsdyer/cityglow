"""Project the same NASA GIBS tile footprints onto a local kilometre grid for both editions."""

from pathlib import Path
import json, math, io, sys, time, hashlib
from urllib.request import urlopen
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "web/maps"
URL = "https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/VIIRS_Night_Lights/default/{year}-01-01/500m/7/{y}/{x}.png"


def bounds(lat, lon):
    dx = 60 / (111.195 * math.cos(math.radians(lat)))
    dy = 40 / 111.195
    return lon - dx, lat + dy, lon + dx, lat - dy


def build(cache):
    OUT.mkdir(exist_ok=True)
    cache.mkdir(exist_ok=True)
    places = json.loads((ROOT / "scripts/places.json").read_text())
    out = []

    def tile(key):
        year, y, x = key
        url = URL.format(year=year, y=y, x=x)
        file = cache / f"{year}-{y}-{x}.png"
        if not file.exists():
            for i in range(3):
                try:
                    b = urlopen(url, timeout=50).read()
                    with Image.open(io.BytesIO(b)) as im:
                        im.verify()
                    file.write_bytes(b)
                    break
                except Exception:
                    if i == 2:
                        raise
                    time.sleep(2 + i)
        return file

    keys = set()
    for slug, title, lat, lon, area, note in places:
        west, north, east, south = bounds(lat, lon)
        l, t, r, b = (
            (west + 180) / 2.25,
            (90 - north) / 2.25,
            (east + 180) / 2.25,
            (90 - south) / 2.25,
        )
        tiles = [
            [y, x] for y in range(int(t), int(b) + 1) for x in range(int(l), int(r) + 1)
        ]
        out.append(
            dict(
                slug=slug,
                title=title,
                lat=lat,
                lon=lon,
                area=area,
                note=note,
                tiles=tiles,
            )
        )
        for yr in (2012, 2016):
            keys.update((yr, y, x) for y, x in tiles)
    with ThreadPoolExecutor(6) as pool:
        list(pool.map(tile, sorted(keys)))
    for p in out:
        w, n, e, s = bounds(p["lat"], p["lon"])
        x0, y0 = int((w + 180) / 2.25), int((90 - n) / 2.25)
        for yr in (2012, 2016):
            image = Image.new("RGB", (1536, 1024), "black")
            for y, x in p["tiles"]:
                im = Image.open(tile((yr, y, x))).convert("RGBA")
                assert im.size == (512, 512)
                image.paste(im, ((x - x0) * 512, (y - y0) * 512), im)
            box = tuple(
                512 * a
                for a in (
                    (w + 180) / 2.25 - x0,
                    (90 - n) / 2.25 - y0,
                    (e + 180) / 2.25 - x0,
                    (90 - s) / 2.25 - y0,
                )
            )
            target = image.resize((720, 480), Image.Resampling.BILINEAR, box)
            if not target.getbbox():
                raise ValueError(p["slug"])
            target.save(OUT / f"{p['slug']}-{yr}.webp", quality=95)
    (OUT / "index.json").write_text(
        json.dumps(
            dict(
                url=URL,
                places=out,
                tiles={
                    tile(k).name: hashlib.sha256(tile(k).read_bytes()).hexdigest()
                    for k in sorted(keys)
                },
            ),
            ensure_ascii=False,
            indent=2,
        )
        + "\n"
    )


if __name__ == "__main__":
    build(Path(sys.argv[1]))
