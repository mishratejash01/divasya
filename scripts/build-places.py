"""Build public/places.json, the offline city list behind the place-search dropdown
(components/place-input.tsx, lib/places.ts).

Source: GeoNames (https://www.geonames.org/), CC BY 4.0. See CREDITS.md.
  - India: every town in cities5000.txt (population 5,000 and over)
  - Rest of the world: the largest places in cities15000.txt, up to WORLD_MAX
  - admin1CodesASCII.txt for state / region names, countryInfo.txt for countries

Usage (downloads are not kept in the repo):
  curl -O https://download.geonames.org/export/dump/cities5000.zip   (unzip it)
  curl -O https://download.geonames.org/export/dump/cities15000.zip  (unzip it)
  curl -O https://download.geonames.org/export/dump/admin1CodesASCII.txt
  curl -O https://download.geonames.org/export/dump/countryInfo.txt
  python scripts/build-places.py <folder with those files> public/places.json

Output shape (compact, indexes into the lookup tables):
  { "v": 1, "r": [region...], "c": [country...], "z": [timezone...],
    "p": [[name, regionIdx, countryIdx, lat, lon, tzIdx, populationThousands], ...] }
regionIdx is -1 when the region repeats the name or is unknown.
"""

import json
import os
import sys

WORLD_MAX = 6000


def rows(path):
    with open(path, encoding="utf-8") as f:
        for line in f:
            if line.startswith("#") or not line.strip():
                continue
            yield line.rstrip("\n").split("\t")


def main(src, out):
    admin1 = {r[0]: r[1] for r in rows(os.path.join(src, "admin1CodesASCII.txt"))}
    countries = {r[0]: r[4] for r in rows(os.path.join(src, "countryInfo.txt"))}

    def take(r):
        name, lat, lon, cc, a1, pop, tz = r[1], float(r[4]), float(r[5]), r[8], r[10], int(r[14] or 0), r[17]
        return {"name": name, "lat": lat, "lon": lon, "cc": cc,
                "region": admin1.get(f"{cc}.{a1}", ""), "pop": pop, "tz": tz}

    india = [take(r) for r in rows(os.path.join(src, "cities5000.txt")) if r[8] == "IN"]
    world = [take(r) for r in rows(os.path.join(src, "cities15000.txt")) if r[8] != "IN"]
    world.sort(key=lambda p: -p["pop"])
    world = world[:WORLD_MAX]

    # One entry per name + region + country: the most populous wins.
    best = {}
    for p in india + world:
        if not p["tz"] or p["cc"] not in countries:
            continue
        k = (p["name"].lower(), p["region"].lower(), p["cc"])
        if k not in best or p["pop"] > best[k]["pop"]:
            best[k] = p
    places = sorted(best.values(), key=lambda p: (p["cc"] != "IN", -p["pop"]))

    regions, countries_l, tzs = [], [], []
    ri, ci, zi = {}, {}, {}

    def idx(table, index, v):
        if v not in index:
            index[v] = len(table)
            table.append(v)
        return index[v]

    out_p = []
    for p in places:
        region = p["region"]
        r = -1 if not region or region.lower() == p["name"].lower() else idx(regions, ri, region)
        out_p.append([
            p["name"], r, idx(countries_l, ci, countries[p["cc"]]),
            round(p["lat"], 3), round(p["lon"], 3), idx(tzs, zi, p["tz"]),
            max(1, round(p["pop"] / 1000)),
        ])

    data = {"v": 1, "r": regions, "c": countries_l, "z": tzs, "p": out_p}
    with open(out, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    n_in = sum(1 for p in places if p["cc"] == "IN")
    print(f"{len(out_p)} places ({n_in} in India), {os.path.getsize(out)} bytes -> {out}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
