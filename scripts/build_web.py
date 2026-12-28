"""Generate the standalone GitHub Pages static web version inside docs/."""
from __future__ import annotations

import json
import re
import shutil
import subprocess
import time
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WEB_DIR = ROOT / "web"
DATA_DIR = ROOT / "data"
ASSETS_DIR = ROOT / "assets"
DOCS_DIR = ROOT / "docs"
BUILD_VER = str(int(time.time()))


def get_version_label() -> str:
    ts = datetime.now().strftime("%Y.%m.%d-%H%M")
    sha = ""
    try:
        sha = subprocess.check_output(
            ["git", "rev-parse", "--short", "HEAD"], cwd=ROOT, text=True, stderr=subprocess.DEVNULL
        ).strip()
    except Exception:
        pass
    return f"v{ts}" + (f" · {sha}" if sha else "")

GOOGLE_FONTS_HEAD = f"""  <link rel="icon" type="image/png" href="./assets/icon.png" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=LXGW+WenKai+TC:wght@400;700&family=Noto+Serif+TC:wght@600;700&family=Zen+Maru+Gothic:wght@500;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="./styles.css?v={BUILD_VER}" />"""

MOBILE_CSS = """
/* ==================== Web Responsive (Tablet & Mobile) ==================== */
@media (max-width: 900px) {
  :root {
    --drawer-width: 100vw;
  }
  .top-bar {
    top: 10px;
    left: 10px;
    right: 10px;
    flex-wrap: wrap;
    gap: 8px;
    padding: 8px 10px;
  }
  .brand {
    border-right: none;
    padding-right: 4px;
  }
  .brand-text span {
    display: none;
  }
  .breadcrumb {
    order: 4;
    width: 100%;
    overflow-x: auto;
    padding-top: 2px;
  }
  .search-wrap {
    order: 3;
    max-width: none;
    min-width: 160px;
    flex: 1 1 100%;
    margin-left: 0;
  }
  .top-actions {
    margin-left: auto;
  }
  .region-bar {
    top: 132px;
    left: 10px;
    right: 10px;
    flex-wrap: nowrap;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
  }
  .region-chip {
    flex-shrink: 0;
  }
  .side-drawer {
    top: auto;
    left: 10px;
    right: 10px;
    bottom: 10px;
    width: auto;
    height: 54vh;
    border-radius: 20px;
    transform: translate3d(0, 0, 0);
  }
  .side-drawer.closed {
    transform: translate3d(0, calc(100% + 24px), 0);
  }
  .map-hint {
    display: none;
  }
  .map-controls {
    left: 10px;
    bottom: 12px;
  }
  .detail-backdrop {
    padding: 10px;
  }
  .detail-sheet {
    width: 100%;
    height: 94vh;
    border-radius: 16px;
  }
  .detail-hero {
    height: 240px;
  }
  .detail-hero-overlay h2 {
    font-size: 22px;
  }
  .detail-content {
    padding: 18px 16px 28px;
  }
  .detail-topbar {
    flex-wrap: wrap;
    padding: 10px 12px;
  }
  .form-row.two-col {
    grid-template-columns: 1fr;
  }
}
"""

WEB_STORAGE_HELPERS = """  /* -------------------- Web LocalStorage & Image Picker -------------------- */
  const WEB_STORE_KEY = "japanmap_web_store_v1";

  function normalizeAssetUrl(u) {
    if (!u) return "";
    if (u.startsWith("data:") || u.startsWith("http://") || u.startsWith("https://") || u.startsWith("./")) {
      return u;
    }
    return u.startsWith("/") ? `.${u}` : u;
  }

  function loadWebStore() {
    try {
      const raw = localStorage.getItem(WEB_STORE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
          customAttractions: Array.isArray(parsed.customAttractions) ? parsed.customAttractions : [],
          extraPhotos: parsed.extraPhotos && typeof parsed.extraPhotos === "object" ? parsed.extraPhotos : {},
        };
      }
    } catch (_) {}
    return { favorites: [], customAttractions: [], extraPhotos: {} };
  }

  function saveWebStore() {
    try {
      localStorage.setItem(
        WEB_STORE_KEY,
        JSON.stringify({
          favorites: Array.from(state.favorites),
          customAttractions: state.customAttractions,
          extraPhotos: state.extraPhotos,
        })
      );
      return true;
    } catch (e) {
      alert("瀏覽器本機儲存空間已滿，建議減少上傳圖片張數。");
      return false;
    }
  }

  function resizeFileToDataUrl(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxW = 640;
          const ratio = img.width > maxW ? maxW / img.width : 1;
          const w = Math.max(1, Math.round(img.width * ratio));
          const h = Math.max(1, Math.round(img.height * ratio));
          const c = document.createElement("canvas");
          c.width = w;
          c.height = h;
          const cx = c.getContext("2d");
          cx.drawImage(img, 0, 0, w, h);
          // Community uploads over 155,000 characters are rejected, so step the quality down until it fits
          let quality = 0.7;
          let out = c.toDataURL("image/jpeg", quality);
          while (out.length > 150000 && quality > 0.25) {
            quality -= 0.1;
            out = c.toDataURL("image/jpeg", quality);
          }
          resolve(out);
        };
        img.onerror = () => resolve(null);
        img.src = reader.result;
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
  }
"""


def build_index_html() -> None:
    html = (WEB_DIR / "index.html").read_text(encoding="utf-8")
    html = html.replace('<link rel="stylesheet" href="/web/styles.css" />', GOOGLE_FONTS_HEAD)
    html = html.replace('<script src="/web/i18n.js"></script>', f'<script src="./i18n.js?v={BUILD_VER}"></script>')
    html = html.replace(
        '<script type="module" src="/web/firebase-client.js"></script>',
        f'<script type="module" src="./firebase-client.js?v={BUILD_VER}"></script>',
    )
    html = html.replace('<script src="/web/app.js"></script>', f'<input type="file" id="web-photo-input" accept="image/*" multiple class="hidden" />\n  <script src="./app.js?v={BUILD_VER}"></script>')
    html = html.replace("日本旅圖 — 日本互動地圖桌面版", "日本旅圖 — 互動式日本旅遊地圖")
    html = html.replace("DEV · local", get_version_label())
    (DOCS_DIR / "index.html").write_text(html, encoding="utf-8")


def build_extra_js() -> None:
    for fname in ("i18n.js", "firebase-client.js"):
        src = WEB_DIR / fname
        if src.exists():
            txt = src.read_text(encoding="utf-8")
            if fname == "i18n.js":
                txt = txt.replace("/i18n_${code}.json", f"/i18n_${{code}}.json?v={BUILD_VER}")
            (DOCS_DIR / fname).write_text(txt, encoding="utf-8")


def build_styles_css() -> None:
    css = (WEB_DIR / "styles.css").read_text(encoding="utf-8")
    # Strip local @font-face blocks pointing to /web/fonts/*.ttf (Google Fonts handles web fonts!)
    css = re.sub(r"@font-face\s*\{[^}]*\}\s*", "", css, flags=re.S)
    (DOCS_DIR / "styles.css").write_text(css.strip() + "\n", encoding="utf-8")


def build_app_js() -> None:
    js = (WEB_DIR / "app.js").read_text(encoding="utf-8")

    # 1. Inject web storage + file input helpers before Pure Mercator Math
    js = js.replace(
        "  /* -------------------- Pure Mercator Math -------------------- */",
        WEB_STORAGE_HELPERS + "\n  /* -------------------- Pure Mercator Math -------------------- */",
    )

    # 3. Relative paths with cache-busting version token for GitHub Pages
    js = js.replace('fetch(`/data/muni/${prefCode}.geojson`)', 'fetch(`./data/muni/${prefCode}.geojson`)')
    js = js.replace('fetch("/data/prefectures_light.geojson")', 'fetch("./data/prefectures_light.geojson")')
    js = js.replace('fetch("/data/prefectures.json")', f'fetch("./data/prefectures.json?v={BUILD_VER}")')
    js = js.replace('fetch("/data/attractions.json")', f'fetch("./data/attractions.json?v={BUILD_VER}")')
    js = js.replace('fetch("/data/rail_lines.json")', f'fetch("./data/rail_lines.json?v={BUILD_VER}")')
    js = js.replace('fetch("/data/rail_stations.json")', f'fetch("./data/rail_stations.json?v={BUILD_VER}")')
    js = js.replace('fetch("/data/rail_train_types.json")', f'fetch("./data/rail_train_types.json?v={BUILD_VER}")')
    js = js.replace('fetch("/data/airports.json")', f'fetch("./data/airports.json?v={BUILD_VER}")')

    # 4. Normalize attraction image URLs
    js = js.replace(
        "  function getAttractionImages(att) {\n"
        "    const base = Array.isArray(att.images) ? att.images : [];\n"
        "    const extra = Array.isArray(state.extraPhotos[att.id]) ? state.extraPhotos[att.id] : [];\n"
        "    return [...base, ...extra];\n"
        "  }",
        "  function getAttractionImages(att) {\n"
        "    const base = Array.isArray(att.images) ? att.images : [];\n"
        "    const extra = Array.isArray(state.extraPhotos[att.id]) ? state.extraPhotos[att.id] : [];\n"
        "    return [...base, ...extra].map(normalizeAssetUrl);\n"
        "  }",
    )

    # 5. Replace syncFavorites & pickLocalImages with browser localStorage + Firebase cloud sync & file input
    js = re.sub(
        r"  async function syncFavorites\(\) \{.*?\n  \}",
        "  async function syncFavorites() {\n    updateFavCount();\n    saveWebStore();\n    if (window.FirebaseClient && window.FirebaseClient.getUser()) {\n      window.FirebaseClient.syncUserProfileAndFavorites(Array.from(state.favorites)).catch(() => {});\n    }\n  }",
        js,
        count=1,
        flags=re.S,
    )
    js = re.sub(
        r"  async function pickLocalImages\(\) \{.*?\n  \}",
        """  async function pickLocalImages() {
    const input = document.getElementById("web-photo-input");
    if (!input) return [];
    return new Promise((resolve) => {
      input.value = "";
      input.onchange = async () => {
        const files = Array.from(input.files || []).slice(0, 3);
        const urls = [];
        for (const f of files) {
          const dataUrl = await resizeFileToDataUrl(f);
          if (dataUrl) urls.push(dataUrl);
        }
        resolve(urls);
      };
      input.click();
    });
  }""",
        js,
        count=1,
        flags=re.S,
    )

    # 6. Replace /api/attractions/.../photos, DELETE /api/custom-attractions, POST /api/custom-attractions, and /api/user-store
    js = js.replace(
        'fetch("/api/user-store").then((r) => r.json()).catch(() => ({ favorites: [], customAttractions: [], extraPhotos: {} }))',
        "Promise.resolve(loadWebStore())",
    )

    js = re.sub(
        r"    el\.btnDetailAddPhoto\.addEventListener\(\"click\", async \(\) => \{.*?\n    \}\);",
        """    el.btnDetailAddPhoto.addEventListener("click", async () => {
      if (!state.activeDetailId) return;
      const picked = await pickLocalImages();
      if (!picked.length) return;
      const cur = state.extraPhotos[state.activeDetailId] || [];
      state.extraPhotos[state.activeDetailId] = [...cur, ...picked];
      saveWebStore();
      openAttractionDetail(state.activeDetailId);
      if (state.mode === "prefecture") renderDrawerCards();
    });""",
        js,
        count=1,
        flags=re.S,
    )

    js = re.sub(
        r"    el\.btnDetailDelete\.addEventListener\(\"click\", async \(\) => \{.*?\n    \}\);",
        """    el.btnDetailDelete.addEventListener("click", async () => {
      const aid = state.activeDetailId;
      if (!aid) return;
      const target = allAttractions().find((a) => a.id === aid);
      if (!confirm(t("detail.deleteConfirm"))) return;
      if (target && target.isCommunity && target.docId && window.FirebaseClient) {
        try {
          await window.FirebaseClient.deleteCommunityAttraction(target.docId);
          removeCommunityAttractionLocal(target.id, target.prefCode);
        } catch (err) {
          alert(err.message || "Delete failed");
          return;
        }
      } else {
        state.customAttractions = state.customAttractions.filter((a) => a.id !== aid);
        invalidateAttractionCache();
      }
      state.favorites.delete(aid);
      saveWebStore();
      updateFavCount();
      closeAttractionDetail();
      if (state.selectedPrefCode) {
        rebuildActivePins(state.selectedPrefCode);
        renderDistrictChips();
        renderDrawerCards();
        scheduleRender();
      }
    });""",
        js,
        count=1,
        flags=re.S,
    )

    js = re.sub(
        r"    el\.customForm\.addEventListener\(\"submit\", async \(e\) => \{.*?\n    \}\);",
        """    el.customForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = el.cfName.value.trim();
      if (!name) return;
      if (!window.FirebaseClient || !state.user) {
        openAuthModal({ pendingCustomTarget: { prefCode: state.cfTargetPref, muniCode: state.cfTargetMuni, muniName: state.cfTargetMuniName } });
        return;
      }
      const submitBtn = el.customForm.querySelector("button[type='submit']");
      if (submitBtn) submitBtn.disabled = true;
      try {
        const latVal = el.cfLat && el.cfLat.value.trim() !== "" ? parseFloat(el.cfLat.value) : null;
        const lonVal = el.cfLon && el.cfLon.value.trim() !== "" ? parseFloat(el.cfLon.value) : null;
        const hasGps = Number.isFinite(latVal) && Number.isFinite(lonVal) && latVal >= 20 && latVal <= 46 && lonVal >= 122 && lonVal <= 154;
        const created = await window.FirebaseClient.submitCommunityAttraction({
          prefCode: state.cfTargetPref,
          municipalityCode: state.cfTargetMuni,
          municipalityName: state.cfTargetMuniName,
          name,
          nameJa: el.cfNameJa.value.trim() || name,
          category: el.cfCategory.value || "私房景點",
          tagline: el.cfTagline.value.trim() || "社群旅客推薦景點",
          description: el.cfDescription.value.trim() || "尚未填寫詳細介紹。",
          access: el.cfAccess.value.trim() || "請依當地交通資訊為主",
          bestSeason: "四季皆宜",
          hours: el.cfHours.value.trim() || "依現場公告",
          images: state.cfPhotos.slice(0, 3),
          ...(hasGps ? { lat: latVal, lon: lonVal } : {}),
        });
        state.myCommunityAtts.push(created);
        invalidateAttractionCache();
        closeCustomModal();
        alert(t("community.submittedAlert"));
        if (state.selectedPrefCode) {
          rebuildActivePins(state.selectedPrefCode);
          renderDistrictChips();
          renderDrawerCards();
          scheduleRender();
        }
      } catch (err) {
        console.error(err);
        alert(err.message || "Submit failed");
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });""",
        js,
        count=1,
        flags=re.S,
    )

    (DOCS_DIR / "app.js").write_text(js, encoding="utf-8")


def sync_data_and_assets() -> None:
    # Data
    docs_data = DOCS_DIR / "data"
    docs_muni = docs_data / "muni"
    docs_muni.mkdir(parents=True, exist_ok=True)

    for fname in ("prefectures_light.geojson", "prefectures.json", "i18n_en.json", "i18n_ja.json", "rail_lines.json", "rail_stations.json", "rail_train_types.json", "airports.json"):
        src = DATA_DIR / fname
        if src.exists():
            shutil.copy2(src, docs_data / fname)

    for f in (DATA_DIR / "muni").glob("*.geojson"):
        shutil.copy2(f, docs_muni / f.name)

    # Rewrite attraction image URLs to relative ./assets/images/...
    atts = json.loads((DATA_DIR / "attractions.json").read_text(encoding="utf-8"))
    for a in atts:
        a["images"] = [
            f".{u}" if isinstance(u, str) and u.startswith("/") else u
            for u in a.get("images", [])
        ]
    (docs_data / "attractions.json").write_text(
        json.dumps(atts, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )

    # Assets (icon + 384 images, incremental copy)
    docs_imgs = DOCS_DIR / "assets" / "images"
    docs_imgs.mkdir(parents=True, exist_ok=True)
    if (ASSETS_DIR / "icon.png").exists():
        shutil.copy2(ASSETS_DIR / "icon.png", DOCS_DIR / "assets" / "icon.png")

    copied = 0
    for img in (ASSETS_DIR / "images").glob("*.jpg"):
        dest = docs_imgs / img.name
        if not dest.exists() or dest.stat().st_size != img.stat().st_size:
            shutil.copy2(img, dest)
            copied += 1

    (DOCS_DIR / ".nojekyll").write_text("", encoding="utf-8")
    print(f"Synced docs/data and docs/assets ({copied} images copied/updated).")


def main() -> None:
    DOCS_DIR.mkdir(parents=True, exist_ok=True)
    build_index_html()
    build_styles_css()
    build_extra_js()
    build_app_js()
    sync_data_and_assets()
    total = sum(p.stat().st_size for p in DOCS_DIR.rglob("*") if p.is_file())
    print(f"GitHub Pages web build ready in docs/ ({total / 1048576:.1f} MB)")


if __name__ == "__main__":
    main()
