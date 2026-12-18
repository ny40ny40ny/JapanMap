"""Preprocess official MLIT N02-24 Japan operating railway & station data into compact 60fps JSON."""
from __future__ import annotations

import hashlib
import json
import math
import os
import zipfile
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
ZIP_PATH = Path(os.environ["TEMP"]) / "mlit_n02" / "N02-24_GML.zip"

SUBWAY_OPERATORS = {
    "東京地下鉄",
    "大阪市高速電気軌道",
    "東京都",
    "横浜市",
    "札幌市",
    "仙台市",
    "名古屋市",
    "京都市",
    "神戸市",
    "福岡市",
}

TRAM_MONO_CABLE_CLASSES = {"13", "14", "15", "16", "17", "21", "22", "23", "24", "25"}

SIGNATURE_COLORS = {
    "東海道新幹線": "#0052a5",
    "山陽新幹線": "#0068b7",
    "東北新幹線": "#009944",
    "北海道新幹線": "#6cb33f",
    "上越新幹線": "#e85298",
    "北陸新幹線": "#8f4ca8",
    "九州新幹線": "#d92b2b",
    "西九州新幹線": "#e63946",
    "山手線": "#7cc242",
    "中央線": "#f15a22",
    "京浜東北線": "#00a7db",
    "総武線": "#ffd400",
    "大阪環状線": "#e5171f",
    "銀座線": "#ff9500",
    "丸ノ内線": "#f62e36",
    "日比谷線": "#8f989e",
    "東西線": "#009bbf",
    "千代田線": "#00bb85",
    "有楽町線": "#c1a470",
    "半蔵門線": "#8f76d6",
    "南北線": "#00ac9b",
    "副都心線": "#9c5e31",
    "御堂筋線": "#e5171f",
    "谷町線": "#522886",
    "四つ橋線": "#0078ba",
    "沖縄都市モノレール線": "#c84b31",
}

JR_OP_COLORS = {
    "北海道旅客鉄道": "#00a650",
    "東日本旅客鉄道": "#008c45",
    "東海旅客鉄道": "#f07c19",
    "西日本旅客鉄道": "#0072bc",
    "四国旅客鉄道": "#00a0e9",
    "九州旅客鉄道": "#d92b2b",
}

CAT_PALETTES = {
    "shinkansen": ["#0052a5", "#009944", "#d92b2b", "#8f4ca8", "#e85298"],
    "jr": ["#0072bc", "#008c45", "#f07c19", "#d92b2b", "#00a0e9"],
    "subway": ["#e5171f", "#009bbf", "#ff9500", "#00bb85", "#8f76d6", "#522886", "#0078ba"],
    "private": ["#7b3f8c", "#c85a17", "#1e6b52", "#b83b5e", "#2b5c8f", "#8c583a", "#3c7a89"],
    "third": ["#168aad", "#2a9d8f", "#5e60ce", "#3a86ff", "#4d908e"],
    "tram": ["#d64933", "#e07a5f", "#c84b31", "#bc6c25", "#d95d39"],
}


def pick_category(rc: str, op_type: str, op: str, line: str) -> str:
    if op_type == "1":
        return "shinkansen"
    if rc in TRAM_MONO_CABLE_CLASSES:
        return "tram"
    if op in SUBWAY_OPERATORS and rc == "12":
        return "subway"
    if op_type == "2":
        return "jr"
    if op_type == "3":
        return "subway"
    if op_type == "5":
        return "third"
    return "private"


def pick_color(cat: str, op: str, line: str) -> str:
    for key, col in SIGNATURE_COLORS.items():
        if key in line:
            return col
    if cat == "jr" and op in JR_OP_COLORS:
        return JR_OP_COLORS[op]
    pal = CAT_PALETTES.get(cat, CAT_PALETTES["private"])
    h = int(hashlib.md5(f"{op}|{line}".encode("utf-8")).hexdigest()[:8], 16)
    return pal[h % len(pal)]


def point_line_dist_sq(p: tuple[float, float], a: tuple[float, float], b: tuple[float, float]) -> float:
    dx = b[0] - a[0]
    dy = b[1] - a[1]
    if dx == 0.0 and dy == 0.0:
        return (p[0] - a[0]) ** 2 + (p[1] - a[1]) ** 2
    t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)
    t = max(0.0, min(1.0, t))
    px = a[0] + t * dx
    py = a[1] + t * dy
    return (p[0] - px) ** 2 + (p[1] - py) ** 2


def douglas_peucker(pts: list[tuple[float, float]], tol: float) -> list[tuple[float, float]]:
    if len(pts) <= 2:
        return pts
    tol_sq = tol * tol
    stack = [(0, len(pts) - 1)]
    keep = [False] * len(pts)
    keep[0] = True
    keep[-1] = True
    while stack:
        s, e = stack.pop()
        max_d = -1.0
        idx = -1
        a, b = pts[s], pts[e]
        for i in range(s + 1, e):
            d = point_line_dist_sq(pts[i], a, b)
            if d > max_d:
                max_d = d
                idx = i
        if max_d > tol_sq and idx != -1:
            keep[idx] = True
            stack.append((s, idx))
            stack.append((idx, e))
    return [pts[i] for i, k in enumerate(keep) if k]


def merge_segments(raw_segs: list[list[tuple[float, float]]]) -> list[list[tuple[float, float]]]:
    """Chain segments whose endpoints match within ~5m to cut overhead dramatically."""
    if not raw_segs:
        return []

    def pt_key(p: tuple[float, float]) -> tuple[int, int]:
        return (round(p[0] * 20000), round(p[1] * 20000))

    unused = [list(s) for s in raw_segs if len(s) >= 2]
    adj: dict[tuple[int, int], list[tuple[int, bool]]] = defaultdict(list)
    for i, seg in enumerate(unused):
        adj[pt_key(seg[0])].append((i, False))
        adj[pt_key(seg[-1])].append((i, True))

    used = [False] * len(unused)
    chains: list[list[tuple[float, float]]] = []

    for i in range(len(unused)):
        if used[i]:
            continue
        used[i] = True
        chain = list(unused[i])

        # Extend forward
        while True:
            k = pt_key(chain[-1])
            nxt = None
            for idx, is_end in adj.get(k, ()):
                if not used[idx]:
                    nxt = (idx, is_end)
                    break
            if not nxt:
                break
            idx, is_end = nxt
            used[idx] = True
            s = unused[idx]
            chain.extend(reversed(s[:-1]) if is_end else s[1:])

        # Extend backward
        while True:
            k = pt_key(chain[0])
            prv = None
            for idx, is_end in adj.get(k, ()):
                if not used[idx]:
                    prv = (idx, is_end)
                    break
            if not prv:
                break
            idx, is_end = prv
            used[idx] = True
            s = unused[idx]
            prefix = s[:-1] if is_end else list(reversed(s[1:]))
            chain = prefix + chain

        chains.append(chain)

    return chains


def order_stations_geographically(stns: list[tuple[int, float, float]]) -> list[int]:
    """Order station indices along a line using greedy nearest-neighbor from an extreme endpoint."""
    if len(stns) <= 2:
        return [s[0] for s in stns]
    # Pick endpoint with largest span axis (north-south or east-west)
    xs = [s[1] for s in stns]
    ys = [s[2] for s in stns]
    span_x = max(xs) - min(xs)
    span_y = max(ys) - min(ys)
    if span_y >= span_x:
        start_i = max(range(len(stns)), key=lambda i: stns[i][2])  # northernmost
    else:
        start_i = min(range(len(stns)), key=lambda i: stns[i][1])  # westernmost

    remaining = set(range(len(stns)))
    remaining.remove(start_i)
    ordered = [start_i]
    cur = start_i
    while remaining:
        cx, cy = stns[cur][1], stns[cur][2]
        nxt = min(remaining, key=lambda i: (stns[i][1] - cx) ** 2 + (stns[i][2] - cy) ** 2)
        remaining.remove(nxt)
        ordered.append(nxt)
        cur = nxt
    return [stns[i][0] for i in ordered]


def haversine_km(lon1: float, lat1: float, lon2: float, lat2: float) -> float:
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2) ** 2
    )
    return 6371.0 * 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))


def load_muni_centroids() -> dict[str, tuple[float, float, str]]:
    """Compute (lon, lat, prefCode) centroids for all municipalities from data/muni/*.geojson."""
    centroids: dict[str, tuple[float, float, str]] = {}
    for fp in sorted((DATA_DIR / "muni").glob("*.geojson")):
        pref_code = fp.stem
        fc = json.loads(fp.read_text(encoding="utf-8"))
        for f in fc.get("features", []):
            mc = str(f.get("properties", {}).get("muniCode", ""))
            geom = f.get("geometry", {})
            coords = geom.get("coordinates", [])
            if not mc or not coords:
                continue
            polys = [coords] if geom.get("type") == "Polygon" else coords
            ring = polys[0][0] if polys and polys[0] else []
            if not ring:
                continue
            xs = [p[0] for p in ring]
            ys = [p[1] for p in ring]
            centroids[mc] = ((min(xs) + max(xs)) / 2.0, (min(ys) + max(ys)) / 2.0, pref_code)
    return centroids


def main() -> None:
    if not ZIP_PATH.exists():
        raise FileNotFoundError(f"Missing {ZIP_PATH}")

    print(f"Reading {ZIP_PATH}...")
    with zipfile.ZipFile(ZIP_PATH) as zf:
        sec_fc = json.loads(zf.read("UTF-8/N02-24_RailroadSection.geojson").decode("utf-8"))
        stn_fc = json.loads(zf.read("UTF-8/N02-24_Station.geojson").decode("utf-8"))

    # 1. Group railroad sections by (operator, lineName, railClass, opType)
    grouped_segs: dict[tuple[str, str, str, str], list[list[tuple[float, float]]]] = defaultdict(list)
    for f in sec_fc["features"]:
        p = f["properties"]
        key = (
            (p.get("N02_004") or "").strip(),
            (p.get("N02_003") or "").strip(),
            str(p.get("N02_001") or "12"),
            str(p.get("N02_002") or "4"),
        )
        geom = f["geometry"]
        if geom["type"] == "LineString":
            pts = [(c[0], c[1]) for c in geom["coordinates"]]
            if len(pts) >= 2:
                grouped_segs[key].append(pts)
        elif geom["type"] == "MultiLineString":
            for ls in geom["coordinates"]:
                pts = [(c[0], c[1]) for c in ls]
                if len(pts) >= 2:
                    grouped_segs[key].append(pts)

    # Sort keys deterministically (shinkansen first, then JR, subway, private, third, tram)
    cat_order = {"shinkansen": 0, "jr": 1, "subway": 2, "private": 3, "third": 4, "tram": 5}
    sorted_keys = sorted(
        grouped_segs.keys(),
        key=lambda k: (cat_order[pick_category(k[2], k[3], k[0], k[1])], k[0], k[1]),
    )

    key_to_id: dict[tuple[str, str, str, str], int] = {}
    # Fallback lookup by (op, line) in case a station's rc/opType slightly differs
    opline_to_id: dict[tuple[str, str], int] = {}

    lines_out = []
    total_pts_raw = 0
    total_pts_simp = 0

    for idx, key in enumerate(sorted_keys):
        op, name, rc, op_type = key
        cat = pick_category(rc, op_type, op, name)
        col = pick_color(cat, op, name)
        raw_segs = grouped_segs[key]
        total_pts_raw += sum(len(s) for s in raw_segs)

        chains = merge_segments(raw_segs)
        # Tighter tolerance for short/urban lines (subways/trams), slightly looser for long trunks
        tol = 0.00035 if cat in ("subway", "tram") else 0.00075
        simp_chains = []
        min_x, min_y, max_x, max_y = 999.0, 999.0, -999.0, -999.0
        total_km = 0.0
        for ch in chains:
            sp = douglas_peucker(ch, tol)
            if len(sp) < 2:
                continue
            flat = []
            for p_i, (x, y) in enumerate(sp):
                if p_i > 0:
                    total_km += haversine_km(sp[p_i - 1][0], sp[p_i - 1][1], x, y)
                rx = round(x, 4)
                ry = round(y, 4)
                if rx < min_x: min_x = rx
                if rx > max_x: max_x = rx
                if ry < min_y: min_y = ry
                if ry > max_y: max_y = ry
                flat.append(rx)
                flat.append(ry)
            simp_chains.append(flat)
            total_pts_simp += len(sp)

        key_to_id[key] = idx
        opline_to_id.setdefault((op, name), idx)
        lines_out.append({
            "id": idx,
            "name": name,
            "op": op,
            "cat": cat,
            "rc": rc,
            "col": col,
            "km": round(total_km, 1),
            "regs": [],
            "bbox": [min_x, min_y, max_x, max_y],
            "segs": simp_chains,
            "stns": [],
            "nearAtts": [],
        })

    # 2. Process all operating stations & link them to lines + transfer groups
    # Deduplicate same-station-same-group entries using N02_005g (station group code)
    grp_bucket: dict[str, dict] = {}
    for f in stn_fc["features"]:
        p = f["properties"]
        op = (p.get("N02_004") or "").strip()
        line_name = (p.get("N02_003") or "").strip()
        rc = str(p.get("N02_001") or "12")
        op_type = str(p.get("N02_002") or "4")
        stn_name = (p.get("N02_005") or "").strip()
        if not stn_name:
            continue

        lid = key_to_id.get((op, line_name, rc, op_type))
        if lid is None:
            lid = opline_to_id.get((op, line_name))
        if lid is None:
            continue

        geom = f["geometry"]
        coords = geom["coordinates"]
        if geom["type"] == "Point":
            cx, cy = coords[0], coords[1]
        elif geom["type"] == "LineString":
            mid = coords[len(coords) // 2]
            cx, cy = mid[0], mid[1]
        else:
            flat_pts = coords[0]
            mid = flat_pts[len(flat_pts) // 2]
            cx, cy = mid[0], mid[1]

        grp_code = (p.get("N02_005g") or "").strip()
        # Merge physical transfer hub when N02_005g matches (or name + ~350m proximity)
        bkey = f"g:{grp_code}" if grp_code else f"n:{stn_name}:{round(cx, 2)}:{round(cy, 2)}"
        entry = grp_bucket.get(bkey)
        if not entry:
            entry = {
                "name": stn_name,
                "xs": [],
                "ys": [],
                "lines": set(),
                "grp": grp_code,
            }
            grp_bucket[bkey] = entry
        entry["xs"].append(cx)
        entry["ys"].append(cy)
        entry["lines"].add(lid)

    stations_out = []
    line_stn_coords: dict[int, list[tuple[int, float, float]]] = defaultdict(list)

    for b in grp_bucket.values():
        sx = round(sum(b["xs"]) / len(b["xs"]), 4)
        sy = round(sum(b["ys"]) / len(b["ys"]), 4)
        lids = sorted(b["lines"])
        s_idx = len(stations_out)
        # Compact tuple: [name, lon, lat, lineIds]
        stations_out.append([b["name"], sx, sy, lids])
        for lid in lids:
            line_stn_coords[lid].append((s_idx, sx, sy))

    for lid, stn_tuples in line_stn_coords.items():
        lines_out[lid]["stns"] = order_stations_geographically(stn_tuples)

    # 3. Assign regions to every rail line & precompute nearby attractions
    muni_centroids = load_muni_centroids()
    prefs_meta = json.loads((DATA_DIR / "prefectures.json").read_text(encoding="utf-8"))
    pref_to_reg = {p["code"]: p["regionKey"] for p in prefs_meta}
    # Spatial bucket for fast nearest-municipality region lookup
    muni_pts = [(lon, lat, pref_to_reg.get(pcode, "")) for lon, lat, pcode in muni_centroids.values()]
    muni_grid: dict[tuple[int, int], list[tuple[float, float, str]]] = defaultdict(list)
    for lon, lat, reg in muni_pts:
        muni_grid[(int(lon * 2), int(lat * 2))].append((lon, lat, reg))

    def lookup_region(lon: float, lat: float) -> str:
        gx, gy = int(lon * 2), int(lat * 2)
        best_d = 999.0
        best_r = ""
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for mlon, mlat, mreg in muni_grid.get((gx + dx, gy + dy), ()):
                    d = (lon - mlon) ** 2 + (lat - mlat) ** 2
                    if d < best_d:
                        best_d = d
                        best_r = mreg
        return best_r

    reg_order = {"hokkaido": 0, "tohoku": 1, "kanto": 2, "chubu": 3, "kinki": 4, "chugoku": 5, "shikoku": 6, "kyushu": 7}
    for line in lines_out:
        reg_set = set()
        if line["stns"]:
            # Sample stations (endpoints + evenly spaced) to capture multi-region trunks like Tokaido Shinkansen
            step = max(1, len(line["stns"]) // 16)
            for si in line["stns"][::step] + [line["stns"][-1]]:
                r = lookup_region(stations_out[si][1], stations_out[si][2])
                if r:
                    reg_set.add(r)
        elif line["segs"]:
            b = line["bbox"]
            r = lookup_region((b[0] + b[2]) / 2, (b[1] + b[3]) / 2)
            if r:
                reg_set.add(r)
        line["regs"] = sorted(reg_set, key=lambda r: reg_order.get(r, 9))

    attractions = json.loads((DATA_DIR / "attractions.json").read_text(encoding="utf-8"))
    att_pts = []
    for a in attractions:
        if isinstance(a.get("lat"), (int, float)) and isinstance(a.get("lon"), (int, float)):
            att_pts.append((a["id"], float(a["lon"]), float(a["lat"])))
        else:
            mc = str(a.get("municipalityCode", ""))
            if mc in muni_centroids:
                lon, lat, _ = muni_centroids[mc]
                att_pts.append((a["id"], lon, lat))

    # ~4.5 km exact GPS proximity from any station on the line
    r_sq = 0.048 * 0.048
    for line in lines_out:
        b = line["bbox"]
        # Quick bbox filter against attractions
        cand_atts = [
            ap for ap in att_pts
            if (b[0] - 0.08) <= ap[1] <= (b[2] + 0.08) and (b[1] - 0.08) <= ap[2] <= (b[3] + 0.08)
        ]
        if not cand_atts or not line["stns"]:
            continue
        stn_xy = [(stations_out[si][1], stations_out[si][2]) for si in line["stns"]]
        matched = []
        for aid, ax, ay in cand_atts:
            best_d = 999.0
            for sx, sy in stn_xy:
                d = (ax - sx) ** 2 + (ay - sy) ** 2
                if d < best_d:
                    best_d = d
            if best_d <= r_sq:
                matched.append((best_d, aid))
        matched.sort()
        line["nearAtts"] = [aid for _, aid in matched[:18]]

    # Write compact JSON outputs
    lines_payload = {
        "meta": {
            "source": "MLIT National Land Numerical Information N02-24 (2024)",
            "lineCount": len(lines_out),
            "stationCount": len(stations_out),
        },
        "lines": lines_out,
    }
    lines_path = DATA_DIR / "rail_lines.json"
    stns_path = DATA_DIR / "rail_stations.json"

    lines_path.write_text(json.dumps(lines_payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    stns_path.write_text(json.dumps(stations_out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    cat_counts = defaultdict(int)
    for l in lines_out:
        cat_counts[l["cat"]] += 1

    print(f"Done! Lines: {len(lines_out)}, Unique Stations/Hubs: {len(stations_out)}")
    print(f"Points simplified: {total_pts_raw:,} -> {total_pts_simp:,} ({100*total_pts_simp/max(1,total_pts_raw):.1f}%)")
    print(f"Categories: {dict(cat_counts)}")
    print(f"rail_lines.json: {lines_path.stat().st_size / 1024:.1f} KB")
    print(f"rail_stations.json: {stns_path.stat().st_size / 1024:.1f} KB")
    shink = [l for l in lines_out if l["cat"] == "shinkansen"]
    print("Shinkansen sample:", [(l["name"], len(l["stns"]), len(l["nearAtts"])) for l in shink])


if __name__ == "__main__":
    main()
