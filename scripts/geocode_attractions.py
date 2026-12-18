"""Fetch and GIS-validate exact GPS (lat, lon) coordinates for all 228 attractions via Wikipedia API."""
from __future__ import annotations

import concurrent.futures
import json
import math
import re
import time
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
ATTS_PATH = DATA_DIR / "attractions.json"
PREFS_PATH = DATA_DIR / "prefectures.json"
EN_PATH = DATA_DIR / "i18n_en.json"

HEADERS = {"User-Agent": "JapanMapExplorer/1.0 (https://github.com/ny40ny40ny/JapanMap)"}


def haversine_km(lon1: float, lat1: float, lon2: float, lat2: float) -> float:
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2) ** 2
    )
    return 6371.0 * 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))


def load_geo_bounds() -> tuple[dict[str, tuple[float, float, float, float]], dict[str, tuple[float, float, float, float]]]:
    pref_bbox: dict[str, tuple[float, float, float, float]] = {}
    muni_bbox: dict[str, tuple[float, float, float, float]] = {}
    for fp in sorted((DATA_DIR / "muni").glob("*.geojson")):
        pcode = fp.stem
        fc = json.loads(fp.read_text(encoding="utf-8"))
        pminx, pminy, pmaxx, pmaxy = 999.0, 999.0, -999.0, -999.0
        for f in fc.get("features", []):
            mc = str(f.get("properties", {}).get("muniCode", ""))
            geom = f.get("geometry", {})
            polys = [geom["coordinates"]] if geom.get("type") == "Polygon" else geom.get("coordinates", [])
            mminx, mminy, mmaxx, mmaxy = 999.0, 999.0, -999.0, -999.0
            for poly in polys:
                for pt in poly[0]:
                    x, y = pt[0], pt[1]
                    if x < mminx: mminx = x
                    if x > mmaxx: mmaxx = x
                    if y < mminy: mminy = y
                    if y > mmaxy: mmaxy = y
            if mminx < 900:
                muni_bbox[mc] = (mminx, mminy, mmaxx, mmaxy)
                if mminx < pminx: pminx = mminx
                if mmaxx > pmaxx: pmaxx = mmaxx
                if mminy < pminy: pminy = mminy
                if mmaxy > pmaxy: pmaxy = mmaxy
        pref_bbox[pcode] = (pminx, pminy, pmaxx, pmaxy)
    return pref_bbox, muni_bbox


def in_bbox(lon: float, lat: float, b: tuple[float, float, float, float], pad: float = 0.08) -> bool:
    return (b[0] - pad) <= lon <= (b[2] + pad) and (b[1] - pad) <= lat <= (b[3] + pad)


def query_wiki_coords(client: httpx.Client, lang: str, query_text: str) -> list[tuple[str, float, float]]:
    url = f"https://{lang}.wikipedia.org/w/api.php"
    params = {
        "action": "query",
        "generator": "search",
        "gsrsearch": query_text,
        "gsrlimit": 5,
        "prop": "coordinates",
        "format": "json",
    }
    try:
        r = client.get(url, params=params, timeout=12)
        if r.status_code != 200:
            return []
        pages = r.json().get("query", {}).get("pages", {})
        # Preserve search index order
        ordered = sorted(pages.values(), key=lambda p: p.get("index", 999))
        out = []
        for p in ordered:
            coords = p.get("coordinates")
            if coords and len(coords) > 0:
                c = coords[0]
                out.append((p.get("title", ""), float(c["lat"]), float(c["lon"])))
        return out
    except Exception:
        return []


def geocode_one(
    att: dict,
    pref_ja: str,
    en_name: str,
    p_box: tuple[float, float, float, float],
    m_box: tuple[float, float, float, float] | None,
) -> tuple[str, float | None, float | None, str]:
    aid = att["id"]
    name_ja = (att.get("nameJa") or att.get("name") or "").strip()
    muni_name = (att.get("municipalityName") or "").strip()

    # Build ordered candidate queries (most specific -> broader)
    parts = [p.strip() for p in re.split(r"[・／/＆&、\s]+", name_ja) if len(p.strip()) >= 2]
    queries: list[tuple[str, str]] = [
        ("ja", name_ja),
        ("ja", f"{name_ja} {pref_ja}"),
    ]
    if parts and parts[0] != name_ja:
        queries.append(("ja", parts[0]))
        queries.append(("ja", f"{parts[0]} {pref_ja}"))
    if len(parts) > 1:
        queries.append(("ja", f"{parts[1]} {pref_ja}"))
    if en_name:
        en_first = re.split(r"\s*[&/·(]\s*", en_name)[0].strip()
        queries.append(("en", f"{en_first} Japan"))
        if en_first != en_name:
            queries.append(("en", en_name))

    m_center = None
    if m_box:
        m_center = ((m_box[0] + m_box[2]) / 2.0, (m_box[1] + m_box[3]) / 2.0)

    best_pref_match = None

    with httpx.Client(headers=HEADERS) as client:
        for lang, q in queries:
            cands = query_wiki_coords(client, lang, q)
            # First pass: strictly inside municipality bbox (+ small 0.06 deg pad ~6km)
            if m_box:
                for title, lat, lon in cands:
                    if in_bbox(lon, lat, m_box, pad=0.06):
                        return (aid, round(lat, 5), round(lon, 5), f"{lang}:{title} [muni]")
            # Second pass: inside prefecture bbox (remember closest to muni center)
            for title, lat, lon in cands:
                if in_bbox(lon, lat, p_box, pad=0.05):
                    dist = haversine_km(lon, lat, m_center[0], m_center[1]) if m_center else 0.0
                    if best_pref_match is None or dist < best_pref_match[0]:
                        best_pref_match = (dist, round(lat, 5), round(lon, 5), f"{lang}:{title} [pref,{dist:.1f}km]")
            if best_pref_match and best_pref_match[0] <= 18.0:
                return (aid, best_pref_match[1], best_pref_match[2], best_pref_match[3])

    if best_pref_match:
        return (aid, best_pref_match[1], best_pref_match[2], best_pref_match[3])
    return (aid, None, None, "NOT_FOUND")


def main() -> None:
    atts = json.loads(ATTS_PATH.read_text(encoding="utf-8"))
    prefs = {p["code"]: p for p in json.loads(PREFS_PATH.read_text(encoding="utf-8"))}
    en_atts = json.loads(EN_PATH.read_text(encoding="utf-8")).get("attractions", {})
    pref_bbox, muni_bbox = load_geo_bounds()

    print(f"Geocoding {len(atts)} attractions via Wikipedia API with GIS validation...")
    t0 = time.time()
    results: dict[str, tuple[float | None, float | None, str]] = {}

    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as ex:
        futs = []
        for a in atts:
            pcode = a["prefCode"]
            mcode = a["municipalityCode"]
            p_ja = prefs[pcode]["nameJa"]
            en_name = en_atts.get(a["id"], {}).get("name", "")
            futs.append(ex.submit(geocode_one, a, p_ja, en_name, pref_bbox[pcode], muni_bbox.get(mcode)))
        for fut in concurrent.futures.as_completed(futs):
            aid, lat, lon, src = fut.result()
            results[aid] = (lat, lon, src)

    ok_muni = 0
    ok_pref = 0
    missing = []
    far = []
    for a in atts:
        lat, lon, src = results[a["id"]]
        if lat is not None and lon is not None:
            a["lat"] = lat
            a["lon"] = lon
            if "[muni]" in src:
                ok_muni += 1
            else:
                ok_pref += 1
                far.append((a["id"], a["name"], a["municipalityName"], lat, lon, src))
        else:
            missing.append((a["id"], a["name"], a["nameJa"], a["prefCode"], a["municipalityName"]))

    ATTS_PATH.write_text(json.dumps(atts, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Finished in {time.time() - t0:.1f}s: muni_exact={ok_muni}, pref_match={ok_pref}, missing={len(missing)}")
    if far:
        print(f"\nPrefecture-level matches ({len(far)}):")
        for row in far[:25]:
            print(" ", row)
    if missing:
        print(f"\nMissing ({len(missing)}):")
        for row in missing:
            print(" ", row)


if __name__ == "__main__":
    main()
