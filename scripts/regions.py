"""Retain compact annual measurements and their actual World Bank area IDs."""

import csv, hashlib, math, json, sys, re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "web/regions"
FIELDS = [
    "ntl_mean",
    "ntl_median",
    "ntl_nogf_5km_mean",
    "ntl_quality_prop_0_good",
    "ntl_quality_prop_na",
]


def value(v):
    if v in ("", "NA", "NaN", "NULL"):
        return None
    n = float(v)
    if not math.isfinite(n):
        raise ValueError(v)
    return float(f"{n:.7g}")


def dump(p, v):
    p.write_text(
        json.dumps(v, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + "\n"
    )


def build(path):
    data = {}
    names = {}
    years = set()
    with path.open(encoding="utf-8-sig", newline="") as f:
        for r in csv.DictReader(f):
            code = r["ADM2CD_c"]
            iso = r["ISO_A3"]
            year = int(r["year"])
            years.add(year)
            if not re.fullmatch("[A-Z0-9]{3}", iso):
                raise ValueError(iso)
            label = [r["NAM_2"], r["NAM_1"], r["NAM_0"], iso]
            if code in names and names[code] != label:
                raise ValueError(code)
            names[code] = label
            series = data.setdefault(iso, {}).setdefault(code, {})
            if year in series:
                raise ValueError((code, year))
            series[year] = [value(r[k]) for k in FIELDS]
    assert len(names) > 30000 and min(years) == 2012 and max(years) >= 2024
    for p in json.loads((ROOT / "scripts/places.json").read_text()):
        assert p[4] in names, p[4]
    OUT.mkdir(exist_ok=True)
    for iso, rows in data.items():
        dump(OUT / (iso + ".json"), rows)
    dump(
        OUT / "index.json",
        dict(
            names=names,
            years=sorted(years),
            fields=FIELDS,
            sha256=hashlib.file_digest(path.open("rb"), "sha256").hexdigest(),
        ),
    )
    print(len(names), len(data), sorted(years))


if __name__ == "__main__":
    build(Path(sys.argv[1]))
