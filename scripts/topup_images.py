"""Top up missing attraction photos using Wikipedia article images + short Wikimedia Commons queries."""
import concurrent.futures
import io
import json
import re
import time
from pathlib import Path
from typing import Any

import httpx
from PIL import Image

from build_dataset import ATTRACTIONS, BAD_TITLE_WORDS, DATA_DIR, HEADERS, IMG_DIR, download_and_save_jpg, fetch_json

TARGET = 4


def get_wiki_embedded_images(client: httpx.Client, lang: str, title: str) -> list[str]:
    if not title:
        return []
    data = fetch_json(
        client,
        f"https://{lang}.wikipedia.org/w/api.php",
        {
            "action": "query",
            "format": "json",
            "titles": title,
            "generator": "images",
            "gimlimit": 20,
            "prop": "imageinfo",
            "iiprop": "url|size|mime",
            "iiurlwidth": 960,
            "redirects": 1,
        },
    )
    return _extract_urls(data)


def get_commons_images(client: httpx.Client, query: str) -> list[str]:
    if not query:
        return []
    data = fetch_json(
        client,
        "https://commons.wikimedia.org/w/api.php",
        {
            "action": "query",
            "format": "json",
            "generator": "search",
            "gsrnamespace": 6,
            "gsrsearch": f"{query} filetype:bitmap",
            "gsrlimit": 12,
            "prop": "imageinfo",
            "iiprop": "url|size|mime",
            "iiurlwidth": 960,
        },
    )
    return _extract_urls(data)


def _extract_urls(data: dict[str, Any]) -> list[str]:
    pages = list(data.get("query", {}).get("pages", {}).values())
    scored = []
    for p in pages:
        title = p.get("title", "")
        if BAD_TITLE_WORDS.search(title):
            continue
        ii = (p.get("imageinfo") or [{}])[0]
        if ii.get("mime") not in ("image/jpeg", "image/png"):
            continue
        w, h = ii.get("width", 0), ii.get("height", 0)
        if w < 550 or h < 380:
            continue
        aspect = w / max(h, 1)
        if aspect < 0.85 or aspect > 2.6:
            continue
        turl = ii.get("thumburl") or ii.get("url")
        if turl:
            is_landscape = 0 if (1.15 <= aspect <= 2.0) else 1
            scored.append((is_landscape, p.get("index", 99), turl))
    scored.sort(key=lambda x: (x[0], x[1]))
    return [u for _, _, u in scored]


def topup_one(item: dict[str, Any]) -> tuple[str, list[str]]:
    aid = item["id"]
    existing = sorted(
        [p for p in IMG_DIR.glob(f"{aid}_*.jpg") if p.stat().st_size > 5000]
    )
    if len(existing) >= TARGET:
        return aid, [f"/assets/images/{p.name}" for p in existing[:TARGET]]

    # Track file sizes to avoid exact duplicate downloads
    existing_sizes = {p.stat().st_size for p in existing}
    saved = [f"/assets/images/{p.name}" for p in existing]
    next_idx = len(existing)

    # Clean queries from most specific to broadest
    ja_primary = item["nameJa"].split("・")[0].split("（")[0].strip()
    wiki_en = item.get("wikiTitle", "")
    short_en = " ".join(item.get("commonsQuery", "").split()[:2])

    candidate_urls: list[str] = []
    seen_urls: set[str] = set()

    def add_urls(urls: list[str]) -> None:
        for u in urls:
            # Normalize filename portion for deduplication
            key = u.split("/")[-1].split("?")[0].lower()
            if key not in seen_urls:
                seen_urls.add(key)
                candidate_urls.append(u)

    with httpx.Client(http2=False) as client:
        # 1. Embedded images on enwiki & jawiki
        add_urls(get_wiki_embedded_images(client, "en", wiki_en))
        if len(candidate_urls) < 6:
            add_urls(get_wiki_embedded_images(client, "ja", ja_primary))
        # 2. Short Wikimedia Commons search
        if len(candidate_urls) < 8:
            add_urls(get_commons_images(client, wiki_en))
        if len(candidate_urls) < 8:
            add_urls(get_commons_images(client, ja_primary))
        if len(candidate_urls) < 8:
            add_urls(get_commons_images(client, short_en))

        for url in candidate_urls:
            if next_idx >= TARGET:
                break
            dest = IMG_DIR / f"{aid}_{next_idx}.jpg"
            if download_and_save_jpg(client, url, dest):
                sz = dest.stat().st_size
                if sz in existing_sizes:
                    dest.unlink(missing_ok=True)
                    continue
                existing_sizes.add(sz)
                saved.append(f"/assets/images/{dest.name}")
                next_idx += 1
            time.sleep(0.15)

    print(f"[topup {aid}] -> {len(saved)} images", flush=True)
    return aid, saved


def main() -> None:
    att_path = DATA_DIR / "attractions.json"
    with open(att_path, "r", encoding="utf-8") as f:
        current = json.load(f)

    meta_by_id = {a["id"]: a for a in ATTRACTIONS}
    need = [meta_by_id[c["id"]] for c in current if len(c.get("images", [])) < TARGET]
    print(f"Topping up {len(need)} attractions...")

    updated_map: dict[str, list[str]] = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
        for aid, imgs in ex.map(topup_one, need):
            updated_map[aid] = imgs

    for c in current:
        if c["id"] in updated_map:
            c["images"] = updated_map[c["id"]]

    with open(att_path, "w", encoding="utf-8") as f:
        json.dump(current, f, ensure_ascii=False, indent=2)

    low = [(c["id"], len(c["images"])) for c in current if len(c["images"]) < 3]
    print(f"Topup complete! Total attractions: {len(current)}. Still <3 images: {low}")


if __name__ == "__main__":
    main()
