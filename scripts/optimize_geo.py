"""Pre-generate ultra-lightweight nationwide prefecture GeoJSON and per-prefecture municipality GeoJSONs."""
from __future__ import annotations

import json
import math
from collections import defaultdict
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
RAW_DIR = ROOT / "scripts" / "raw_topo"
MUNI_DIR = DATA_DIR / "muni"
MUNI_DIR.mkdir(parents=True, exist_ok=True)


def decode_arcs(topo: dict[str, Any]) -> list[list[tuple[float, float]]]:
    sx, sy = topo["transform"]["scale"]
    tx, ty = topo["transform"]["translate"]
    decoded: list[list[tuple[float, float]]] = []
    for arc in topo["arcs"]:
        x = y = 0
        pts: list[tuple[float, float]] = []
        for dx, dy in arc:
            x += dx
            y += dy
            pts.append((x * sx + tx, y * sy + ty))
        decoded.append(pts)
    return decoded


def dp_simplify(pts: list[tuple[float, float]], eps: float) -> list[tuple[float, float]]:
    if len(pts) <= 3 or eps <= 0:
        return pts
    # Iterative Douglas-Peucker
    keep = [False] * len(pts)
    keep[0] = True
    keep[-1] = True
    stack = [(0, len(pts) - 1)]
    eps2 = eps * eps
    while stack:
        s, e = stack.pop()
        x1, y1 = pts[s]
        x2, y2 = pts[e]
        dx, dy = x2 - x1, y2 - y1
        len2 = dx * dx + dy * dy
        max_d2 = -1.0
        idx = -1
        for i in range(s + 1, e):
            px, py = pts[i]
            if len2 == 0.0:
                d2 = (px - x1) ** 2 + (py - y1) ** 2
            else:
                t = max(0.0, min(1.0, ((px - x1) * dx + (py - y1) * dy) / len2))
                qx, qy = x1 + t * dx, y1 + t * dy
                d2 = (px - qx) ** 2 + (py - qy) ** 2
            if d2 > max_d2:
                max_d2 = d2
                idx = i
        if max_d2 > eps2 and idx != -1:
            keep[idx] = True
            stack.append((s, idx))
            stack.append((idx, e))
    return [p for p, k in zip(pts, keep) if k]


def get_arc_pts(decoded: list[list[tuple[float, float]]], arc_idx: int) -> list[tuple[float, float]]:
    if arc_idx >= 0:
        return decoded[arc_idx]
    return list(reversed(decoded[~arc_idx]))


def ring_from_arc_indices(decoded: list[list[tuple[float, float]]], indices: list[int]) -> list[tuple[float, float]]:
    ring: list[tuple[float, float]] = []
    for idx in indices:
        pts = get_arc_pts(decoded, idx)
        if ring and pts:
            ring.extend(pts[1:])
        else:
            ring.extend(pts)
    if ring and ring[0] != ring[-1]:
        ring.append(ring[0])
    return ring


def ring_area(ring: list[tuple[float, float]]) -> float:
    a = 0.0
    for i in range(len(ring) - 1):
        a += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1]
    return abs(a) * 0.5


def round_ring(ring: list[tuple[float, float]], ndigits: int) -> list[list[float]]:
    out: list[list[float]] = []
    for x, y in ring:
        rx, ry = round(x, ndigits), round(y, ndigits)
        if not out or out[-1][0] != rx or out[-1][1] != ry:
            out.append([rx, ry])
    if len(out) >= 3 and out[0] != out[-1]:
        out.append(out[0])
    return out


def stitch_arcs(decoded: list[list[tuple[float, float]]], arc_indices: list[int]) -> list[list[tuple[float, float]]]:
    """Stitch directed exterior arcs into closed polygon rings."""
    # Map start point (quantized) -> list of directed arcs
    def key(pt: tuple[float, float]) -> tuple[int, int]:
        return (round(pt[0] * 1e5), round(pt[1] * 1e5))

    adj: dict[tuple[int, int], list[int]] = defaultdict(list)
    used = [False] * len(arc_indices)
    pts_list = [get_arc_pts(decoded, idx) for idx in arc_indices]
    for i, pts in enumerate(pts_list):
        if len(pts) >= 2:
            adj[key(pts[0])].append(i)

    rings: list[list[tuple[float, float]]] = []
    for i in range(len(arc_indices)):
        if used[i] or len(pts_list[i]) < 2:
            continue
        used[i] = True
        ring = list(pts_list[i])
        start_k = key(ring[0])
        while True:
            cur_k = key(ring[-1])
            if cur_k == start_k and len(ring) >= 4:
                break
            nxt = -1
            for cand in adj.get(cur_k, []):
                if not used[cand]:
                    nxt = cand
                    break
            if nxt == -1:
                break
            used[nxt] = True
            ring.extend(pts_list[nxt][1:])
        if len(ring) >= 4:
            if ring[0] != ring[-1]:
                ring.append(ring[0])
            rings.append(ring)
    return rings


def merge_prefecture_rings(
    decoded: list[list[tuple[float, float]]],
    geoms: list[dict[str, Any]],
) -> list[list[tuple[float, float]]]:
    """Topological merge of polygons belonging to one prefecture: cancel interior shared arcs."""
    arc_counts: dict[int, int] = defaultdict(int)
    directed_arcs: list[int] = []

    def visit_poly(poly_arcs: list[list[int]]) -> None:
        for ring in poly_arcs:
            for a in ring:
                canon = a if a >= 0 else ~a
                arc_counts[canon] += 1
                directed_arcs.append(a)

    for g in geoms:
        if g["type"] == "Polygon":
            visit_poly(g["arcs"])
        elif g["type"] == "MultiPolygon":
            for poly in g["arcs"]:
                visit_poly(poly)

    exterior = [a for a in directed_arcs if arc_counts[a if a >= 0 else ~a] == 1]
    return stitch_arcs(decoded, exterior)


def build_prefectures_light() -> None:
    with open(RAW_DIR / "N03-21_s0001.json", "r", encoding="utf-8") as f:
        topo = json.load(f)
    with open(DATA_DIR / "prefectures.json", "r", encoding="utf-8") as f:
        prefs = json.load(f)

    decoded = decode_arcs(topo)
    geoms = topo["objects"]["N03-21_210101"]["geometries"]
    by_pref: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for g in geoms:
        c = (g.get("properties") or {}).get("N03_007")
        if c:
            by_pref[str(c)[:2]].append(g)

    features = []
    total_verts = 0
    for p in prefs:
        code = p["code"]
        rings = merge_prefecture_rings(decoded, by_pref.get(code, []))
        # Filter micro-rocks (< 0.00012 deg^2) unless prefecture has very few rings
        rings_with_area = [(ring_area(r), r) for r in rings]
        rings_with_area.sort(key=lambda x: x[0], reverse=True)
        min_area = 0.00012 if code != "47" else 0.00004
        kept = []
        for idx, (area, r) in enumerate(rings_with_area):
            if idx == 0 or area >= min_area:
                simp = dp_simplify(r, 0.0035 if code != "47" else 0.002)
                rr = round_ring(simp, 3)
                if len(rr) >= 4:
                    kept.append([rr])
                    total_verts += len(rr)
        features.append({
            "type": "Feature",
            "properties": {"code": code},
            "geometry": {"type": "MultiPolygon", "coordinates": kept},
        })

    fc = {"type": "FeatureCollection", "features": features}
    out_path = DATA_DIR / "prefectures_light.geojson"
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(fc, f, separators=(",", ":"))
    print(f"Built {out_path.name}: {out_path.stat().st_size:,} bytes, {total_verts:,} total vertices across 47 prefs!")


def build_per_prefecture_munis() -> None:
    # Use s0001 for super smooth rendering, or lightly simplified s0010 for crisp district borders!
    with open(RAW_DIR / "N03-21_210101.json", "r", encoding="utf-8") as f:
        topo = json.load(f)

    decoded = decode_arcs(topo)
    geoms = topo["objects"]["N03-21_210101"]["geometries"]
    by_pref: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for g in geoms:
        c = (g.get("properties") or {}).get("N03_007")
        if c:
            by_pref[str(c)[:2]].append(g)

    max_verts = 0
    total_size = 0
    for pref_code, glist in sorted(by_pref.items()):
        feats = []
        pref_verts = 0
        if pref_code == "01":
            eps = 0.004
        elif pref_code in ("13", "27", "47"):
            eps = 0.0006
        else:
            eps = 0.0014
        for g in glist:
            props = g["properties"]
            mcode = str(props["N03_007"])
            raw_polys = [g["arcs"]] if g["type"] == "Polygon" else g["arcs"]
            out_polys = []
            poly_candidates = []
            for poly in raw_polys:
                outer = ring_from_arc_indices(decoded, poly[0])
                area = ring_area(outer)
                poly_candidates.append((area, poly, outer))
            poly_candidates.sort(key=lambda x: x[0], reverse=True)
            for idx, (area, poly, outer) in enumerate(poly_candidates):
                # Keep main polygon + any non-microscopic island
                if idx > 0 and area < 0.00003:
                    continue
                outer_r = round_ring(dp_simplify(outer, eps), 4)
                if len(outer_r) < 4:
                    continue
                rings_out = [outer_r]
                pref_verts += len(outer_r)
                for hole_arcs in poly[1:]:
                    hole = ring_from_arc_indices(decoded, hole_arcs)
                    if ring_area(hole) < 0.00003:
                        continue
                    hole_r = round_ring(dp_simplify(hole, eps), 4)
                    if len(hole_r) >= 4:
                        rings_out.append(hole_r)
                        pref_verts += len(hole_r)
                out_polys.append(rings_out)

            if not out_polys:
                continue
            feats.append({
                "type": "Feature",
                "properties": {
                    "prefCode": pref_code,
                    "muniCode": mcode,
                    "N03_003": props.get("N03_003") or "",
                    "N03_004": props.get("N03_004") or "",
                },
                "geometry": (
                    {"type": "Polygon", "coordinates": out_polys[0]}
                    if len(out_polys) == 1
                    else {"type": "MultiPolygon", "coordinates": out_polys}
                ),
            })

        out_path = MUNI_DIR / f"{pref_code}.geojson"
        with open(out_path, "w", encoding="utf-8") as f:
            json.dump({"type": "FeatureCollection", "features": feats}, f, ensure_ascii=False, separators=(",", ":"))
        sz = out_path.stat().st_size
        total_size += sz
        max_verts = max(max_verts, pref_verts)

    print(f"Built 47 per-prefecture files in data/muni/: total {total_size:,} bytes, max single-pref vertices = {max_verts:,}")


if __name__ == "__main__":
    build_prefectures_light()
    build_per_prefecture_munis()
