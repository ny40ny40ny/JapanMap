/* ============================================================
   日本旅圖 Japan Explorer — 60fps HTML5 Canvas Path2D Engine
   Zero external libraries · Hardware-accelerated · 0% Idle CPU
   ============================================================ */
(() => {
  "use strict";

  const DEG = Math.PI / 180;

  const REGION_COLORS = {
    hokkaido: "#a8cbb7",
    tohoku: "#c5d9a5",
    kanto: "#e8bfb4",
    chubu: "#ebd69e",
    kinki: "#c9bfe0",
    chugoku: "#aad1d7",
    shikoku: "#edc69e",
    kyushu: "#eab5c0",
  };

  const REGION_HOVER_COLORS = {
    hokkaido: "#8fbb9f",
    tohoku: "#b0cb87",
    kanto: "#dda698",
    chubu: "#dfc37d",
    kinki: "#b5a6d4",
    chugoku: "#8fc0c7",
    shikoku: "#e1b07d",
    kyushu: "#df9aa9",
  };

  function isMobileViewport() {
    return stageWidth <= 900;
  }

  function getInsetBox() {
    if (stageWidth <= 600) {
      return { x: 10, y: 102, w: 112, h: 88 };
    }
    if (stageWidth <= 900) {
      return { x: 12, y: 106, w: 140, h: 108 };
    }
    return { x: 22, y: 132, w: 196, h: 152 };
  }

  function getViewportInsets(drawerOpen) {
    const mobile = isMobileViewport();
    const topBarEl = document.querySelector(".top-bar");
    const topBarBottom = topBarEl ? Math.round(topBarEl.getBoundingClientRect().bottom) : 56;
    const isPeek = el.drawer.classList.contains("peek");
    const isExpanded = el.drawer.classList.contains("expanded");
    const top = mobile ? (state.mode === "japan" ? topBarBottom + 46 : topBarBottom + 8) : 76;
    const right = !mobile && drawerOpen ? 468 : 0;
    const bottom = mobile
      ? (drawerOpen
          ? (isPeek ? 104 : isExpanded ? Math.round(stageHeight * 0.84) + 12 : Math.round(stageHeight * 0.56) + 48)
          : 60)
      : 48;
    return { top, right, bottom };
  }

  // Application State
  const state = {
    prefectures: [],
    prefByCode: new Map(),
    baseAttractions: [],
    customAttractions: [],
    favorites: new Set(),
    extraPhotos: {},

    // Raw geojson cached for window resize rebuild
    rawPrefGeo: null,
    rawMuniGeoByPref: new Map(),

    // Compiled Path2D map geometries (rebuilt only on init / resize)
    prefItems: [],
    prefItemByCode: new Map(),
    muniItemsByPref: new Map(),
    muniBatchesByPref: new Map(),
    muniItemByCode: new Map(),
    activePins: [],
    okinawaInsetPath: null,
    graticulePath: null,

    // View & interaction state
    mode: "japan", // 'japan' | 'prefecture' | 'favorites'
    activeRegion: "all",
    selectedPrefCode: null,
    selectedMuniCode: null,
    includeIslands: false,
    showAllInPref: false,
    activeDetailId: null,

    // Hover state (only redraws when target actually changes!)
    hoverTarget: null, // { type: 'pref'|'muni'|'pin'|'inset', code }

    // Camera state (map-space -> screen-space: sx = mx * k + tx, sy = my * k + ty)
    cam: { k: 1, tx: 0, ty: 0 },
    animId: 0,

    // Pointer drag & multi-touch pinch state
    dragging: false,
    dragStartX: 0,
    dragStartY: 0,
    dragLastX: 0,
    dragLastY: 0,
    dragMoved: false,
    activePointers: new Map(),
    pinchStartDist: 0,
    pinchLastMidX: 0,
    pinchLastMidY: 0,

    // Lightbox & custom modal state
    lbImages: [],
    lbTitle: "",
    lbIndex: 0,
    cfPhotos: [],
    cfTargetPref: null,
    cfTargetMuni: null,
    cfTargetMuniName: "",
  };

  // Projection parameters (computed per viewport size)
  let stageWidth = 1280;
  let stageHeight = 800;
  let dpr = 1;
  let projParams = { minLon: 128, maxMy: 0.9, scale: 1, ox: 0, oy: 0 };

  let canvas, ctx;
  let renderQueued = false;
  let tooltipRaf = 0;
  let pendingTooltipEvt = null;

  // DOM Elements
  const el = {
    app: document.getElementById("app"),
    stage: document.getElementById("map-stage"),
    canvas: document.getElementById("japan-canvas"),
    loading: document.getElementById("loading-overlay"),
    tooltip: document.getElementById("map-tooltip"),
    breadcrumb: document.getElementById("breadcrumb"),
    regionBar: document.getElementById("region-bar"),
    btnHome: document.getElementById("btn-home"),
    btnBackJapan: document.getElementById("btn-back-japan"),
    btnToggleIslands: document.getElementById("btn-toggle-islands"),
    btnZoomIn: document.getElementById("btn-zoom-in"),
    btnZoomOut: document.getElementById("btn-zoom-out"),
    btnZoomReset: document.getElementById("btn-zoom-reset"),
    mapHint: document.getElementById("map-hint"),
    mapHintText: document.getElementById("map-hint-text"),

    searchWrap: document.getElementById("search-wrap"),
    btnMobileSearch: document.getElementById("btn-mobile-search"),
    searchInput: document.getElementById("search-input"),
    searchClear: document.getElementById("search-clear"),
    searchDropdown: document.getElementById("search-dropdown"),

    btnFavorites: document.getElementById("btn-favorites"),
    favCount: document.getElementById("fav-count"),
    fontSelect: document.getElementById("font-select"),
    btnMobileTypo: document.getElementById("btn-mobile-typo"),
    mobileSizeBadge: document.getElementById("mobile-size-badge"),
    typoPopover: document.getElementById("typo-popover"),

    drawer: document.getElementById("side-drawer"),
    drawerScrollWrap: document.getElementById("drawer-scroll-wrap"),
    mobileSheetBar: document.getElementById("mobile-sheet-bar"),
    btnSheetExpand: document.getElementById("btn-sheet-expand"),
    btnSheetPeek: document.getElementById("btn-sheet-peek"),
    drawerKicker: document.getElementById("drawer-kicker"),
    drawerTitle: document.getElementById("drawer-title"),
    drawerSubtitle: document.getElementById("drawer-subtitle"),
    btnDrawerClose: document.getElementById("btn-drawer-close"),
    districtStrip: document.getElementById("district-strip"),
    districtChips: document.getElementById("district-chips"),
    btnShowAllPref: document.getElementById("btn-show-all-pref"),
    drawerBody: document.getElementById("drawer-body"),

    detailBackdrop: document.getElementById("detail-backdrop"),
    detailScroll: document.getElementById("detail-scroll"),
    btnDetailClose: document.getElementById("btn-detail-close"),
    btnDetailFav: document.getElementById("btn-detail-fav"),
    btnDetailAddPhoto: document.getElementById("btn-detail-add-photo"),
    btnDetailDelete: document.getElementById("btn-detail-delete"),
    detailHero: document.getElementById("detail-hero"),
    detailHeroImg: document.getElementById("detail-hero-img"),
    btnHeroLightbox: document.getElementById("btn-hero-lightbox"),
    detailLocation: document.getElementById("detail-location"),
    detailCategory: document.getElementById("detail-category"),
    detailName: document.getElementById("detail-name"),
    detailNameJa: document.getElementById("detail-name-ja"),
    detailDescription: document.getElementById("detail-description"),
    detailHighlightsSection: document.getElementById("detail-highlights-section"),
    detailHighlights: document.getElementById("detail-highlights"),
    detailAccess: document.getElementById("detail-access"),
    detailSeason: document.getElementById("detail-season"),
    detailHours: document.getElementById("detail-hours"),
    detailGalleryCount: document.getElementById("detail-gallery-count"),
    detailGallery: document.getElementById("detail-gallery"),

    lightbox: document.getElementById("lightbox"),
    lbClose: document.getElementById("lb-close"),
    lbPrev: document.getElementById("lb-prev"),
    lbNext: document.getElementById("lb-next"),
    lbImg: document.getElementById("lb-img"),
    lbTitle: document.getElementById("lb-title"),
    lbCounter: document.getElementById("lb-counter"),
    lbThumbs: document.getElementById("lb-thumbs"),

    customBackdrop: document.getElementById("custom-modal-backdrop"),
    customLocation: document.getElementById("custom-modal-location"),
    btnCustomClose: document.getElementById("btn-custom-close"),
    btnCustomCancel: document.getElementById("btn-custom-cancel"),
    customForm: document.getElementById("custom-form"),
    cfName: document.getElementById("cf-name"),
    cfNameJa: document.getElementById("cf-name-ja"),
    cfCategory: document.getElementById("cf-category"),
    cfTagline: document.getElementById("cf-tagline"),
    cfDescription: document.getElementById("cf-description"),
    cfAccess: document.getElementById("cf-access"),
    cfHours: document.getElementById("cf-hours"),
    btnCfPickPhotos: document.getElementById("btn-cf-pick-photos"),
    cfPhotoPreview: document.getElementById("cf-photo-preview"),
  };

  /* -------------------- Typography Theme Helpers -------------------- */
  const CANVAS_FONT_MAP = {
    editorial: '"LXGW WenKai TC", "Noto Serif TC", "Microsoft JhengHei UI", sans-serif',
    wenkai: '"LXGW WenKai TC", "Microsoft JhengHei UI", sans-serif',
    rounded: '"Zen Maru Gothic", "LXGW WenKai TC", "Microsoft JhengHei UI", sans-serif',
  };

  const CANVAS_TITLE_FONT_MAP = {
    editorial: '"Noto Serif TC", "LXGW WenKai TC", serif',
    wenkai: '"LXGW WenKai TC", serif',
    rounded: '"Zen Maru Gothic", "LXGW WenKai TC", sans-serif',
  };

  const FONT_SIZE_SCALES = { sm: 0.88, md: 1.0, lg: 1.2 };
  const FONT_SIZE_LABELS = { sm: "小", md: "中", lg: "大" };

  function getActiveFontTheme() {
    return document.documentElement.dataset.font || "editorial";
  }

  function getActiveFontScale() {
    const key = document.documentElement.dataset.fontSize || "md";
    return FONT_SIZE_SCALES[key] || 1.0;
  }

  function applyFontTheme(themeKey) {
    const key = CANVAS_FONT_MAP[themeKey] ? themeKey : "editorial";
    document.documentElement.dataset.font = key;
    if (el.fontSelect) el.fontSelect.value = key;
    document.querySelectorAll(".font-opt").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.fontOpt === key);
    });
    try {
      localStorage.setItem("japanmap_font", key);
    } catch (_) {}
    scheduleRender();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => scheduleRender());
    }
  }

  function applyFontSize(sizeKey) {
    const key = FONT_SIZE_SCALES[sizeKey] ? sizeKey : "md";
    document.documentElement.dataset.fontSize = key;
    document.querySelectorAll(".size-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.size === key);
    });
    if (el.mobileSizeBadge) {
      el.mobileSizeBadge.textContent = FONT_SIZE_LABELS[key];
    }
    try {
      localStorage.setItem("japanmap_font_size", key);
    } catch (_) {}
    scheduleRender();
  }

  /* -------------------- Web LocalStorage & Image Picker -------------------- */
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
          const maxW = 720;
          const ratio = img.width > maxW ? maxW / img.width : 1;
          const w = Math.max(1, Math.round(img.width * ratio));
          const h = Math.max(1, Math.round(img.height * ratio));
          const c = document.createElement("canvas");
          c.width = w;
          c.height = h;
          const cx = c.getContext("2d");
          cx.drawImage(img, 0, 0, w, h);
          resolve(c.toDataURL("image/jpeg", 0.78));
        };
        img.onerror = () => resolve(null);
        img.src = reader.result;
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
  }

  /* -------------------- Pure Mercator Math -------------------- */
  function mercY(lat) {
    return Math.log(Math.tan(Math.PI / 4 + (lat * DEG) / 2));
  }

  function project(lon, lat) {
    return [
      projParams.ox + (lon - projParams.minLon) * DEG * projParams.scale,
      projParams.oy + (projParams.maxMy - mercY(lat)) * projParams.scale,
    ];
  }

  function computeProjection(prefGeo) {
    let minLon = Infinity, maxLon = -Infinity;
    let minMy = Infinity, maxMy = -Infinity;

    for (const f of prefGeo.features) {
      if (f.properties.code === "47") continue;
      for (const poly of f.geometry.coordinates) {
        const ring = poly[0];
        if (!ring || !ring.length) continue;
        // Skip remote Pacific islands for balanced nationwide fit
        if (ring[0][1] < 29.8 || ring[0][0] > 146.5) continue;
        for (let i = 0; i < ring.length; i++) {
          const lon = ring[i][0];
          const my = mercY(ring[i][1]);
          if (lon < minLon) minLon = lon;
          if (lon > maxLon) maxLon = lon;
          if (my < minMy) minMy = my;
          if (my > maxMy) maxMy = my;
        }
      }
    }

    const mobile = isMobileViewport();
    const padLeft = mobile ? 14 : 86;
    const padRight = mobile ? 14 : 68;
    const padTop = mobile ? 116 : 122;
    const padBottom = mobile ? 68 : 60;
    const availW = Math.max(240, stageWidth - padLeft - padRight);
    const availH = Math.max(220, stageHeight - padTop - padBottom);

    const spanX = (maxLon - minLon) * DEG;
    const spanY = maxMy - minMy;
    const scale = Math.min(availW / spanX, availH / spanY);
    const ox = padLeft + (availW - spanX * scale) / 2;
    const oy = padTop + (availH - spanY * scale) / 2;
    projParams = { minLon, maxMy, scale, ox, oy };
  }

  function compilePolygons(geometry, projFn) {
    const path = new Path2D();
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    let mainMinX = Infinity, mainMinY = Infinity, mainMaxX = -Infinity, mainMaxY = -Infinity;
    let firstPolyCenter = null;

    const polys = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
    for (let pIdx = 0; pIdx < polys.length; pIdx++) {
      const poly = polys[pIdx];
      let pMinX = Infinity, pMinY = Infinity, pMaxX = -Infinity, pMaxY = -Infinity;
      const outer = poly[0];
      const isMain = outer && outer.length && outer[0][1] >= 29.8 && outer[0][0] <= 146.5;

      for (let rIdx = 0; rIdx < poly.length; rIdx++) {
        const ring = poly[rIdx];
        for (let i = 0; i < ring.length; i++) {
          const [x, y] = projFn(ring[i][0], ring[i][1]);
          if (i === 0) path.moveTo(x, y);
          else path.lineTo(x, y);
          if (rIdx === 0) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
            if (pIdx === 0) {
              if (x < pMinX) pMinX = x;
              if (x > pMaxX) pMaxX = x;
              if (y < pMinY) pMinY = y;
              if (y > pMaxY) pMaxY = y;
            }
            if (isMain) {
              if (x < mainMinX) mainMinX = x;
              if (x > mainMaxX) mainMaxX = x;
              if (y < mainMinY) mainMinY = y;
              if (y > mainMaxY) mainMaxY = y;
            }
          }
        }
        path.closePath();
      }
      if (pIdx === 0 && Number.isFinite(pMinX)) {
        firstPolyCenter = [(pMinX + pMaxX) / 2, (pMinY + pMaxY) / 2];
      }
    }

    const bbox = [minX, minY, maxX, maxY];
    const mainBbox = Number.isFinite(mainMinX) ? [mainMinX, mainMinY, mainMaxX, mainMaxY] : bbox;
    return { path2d: path, bbox, mainBbox, center: firstPolyCenter || [(minX + maxX) / 2, (minY + maxY) / 2] };
  }

  function buildGraticulePath() {
    const p = new Path2D();
    for (let lon = 122; lon <= 150; lon += 2) {
      const [x1, y1] = project(lon, 22);
      const [x2, y2] = project(lon, 48);
      p.moveTo(x1, y1);
      p.lineTo(x2, y2);
    }
    for (let lat = 24; lat <= 46; lat += 2) {
      const [x1, y1] = project(122, lat);
      const [x2, y2] = project(150, lat);
      p.moveTo(x1, y1);
      p.lineTo(x2, y2);
    }
    return p;
  }

  function buildOkinawaInsetPath(okiFeature) {
    if (!okiFeature) return null;
    let minLon = Infinity, maxLon = -Infinity, minMy = Infinity, maxMy = -Infinity;
    for (const poly of okiFeature.geometry.coordinates) {
      const ring = poly[0];
      if (!ring || !ring.length) continue;
      // Fit main Okinawa + Miyako + Ishigaki cleanly inside inset box
      if (ring[0][0] > 129.8) continue;
      for (let i = 0; i < ring.length; i++) {
        const lon = ring[i][0];
        const my = mercY(ring[i][1]);
        if (lon < minLon) minLon = lon;
        if (lon > maxLon) maxLon = lon;
        if (my < minMy) minMy = my;
        if (my > maxMy) maxMy = my;
      }
    }
    const box = getInsetBox();
    const compact = box.w < 140;
    const padX = compact ? 8 : 14;
    const padTop = compact ? 30 : 44;
    const padBottom = compact ? 8 : 12;
    const w = box.w - padX * 2;
    const h = box.h - padTop - padBottom;
    const spanX = (maxLon - minLon) * DEG;
    const spanY = maxMy - minMy;
    const sc = Math.min(w / spanX, h / spanY);
    const ox = box.x + padX + (w - spanX * sc) / 2;
    const oy = box.y + padTop + (h - spanY * sc) / 2;
    const projInset = (lon, lat) => [ox + (lon - minLon) * DEG * sc, oy + (maxMy - mercY(lat)) * sc];
    return compilePolygons(okiFeature.geometry, projInset).path2d;
  }

  function compileAllPrefectures() {
    state.prefItems = [];
    state.prefItemByCode.clear();
    let okiRaw = null;

    for (const f of state.rawPrefGeo.features) {
      const code = f.properties.code;
      const meta = state.prefByCode.get(code);
      if (!meta) continue;
      if (code === "47") okiRaw = f;
      const compiled = compilePolygons(f.geometry, project);
      const item = {
        code,
        meta,
        shortName: meta.nameZh.replace(/[県縣府都]$/, ""),
        path2d: compiled.path2d,
        bbox: compiled.bbox,
        mainBbox: compiled.mainBbox,
        labelPos: compiled.center,
      };
      state.prefItems.push(item);
      state.prefItemByCode.set(code, item);
    }

    state.okinawaInsetPath = buildOkinawaInsetPath(okiRaw);
    state.graticulePath = buildGraticulePath();

    // Recompile any already-cached municipalities to match new viewport projection
    state.muniItemsByPref.clear();
    state.muniBatchesByPref.clear();
    state.muniItemByCode.clear();
    for (const [prefCode, rawFc] of state.rawMuniGeoByPref.entries()) {
      compileMunicipalitiesForPref(prefCode, rawFc);
    }
    if (state.selectedPrefCode) {
      rebuildActivePins(state.selectedPrefCode);
    }
  }

  function rebuildMuniBatch(prefCode) {
    const list = state.muniItemsByPref.get(prefCode) || [];
    const pinCodeSet = new Set(getAttractionsByPref(prefCode).map((a) => a.municipalityCode));
    const plainBatch = new Path2D();
    const attBatch = new Path2D();
    for (let i = 0; i < list.length; i++) {
      const m = list[i];
      if (pinCodeSet.has(m.muniCode)) attBatch.addPath(m.path2d);
      else plainBatch.addPath(m.path2d);
    }
    state.muniBatchesByPref.set(prefCode, { plainBatch, attBatch });
  }

  function compileMunicipalitiesForPref(prefCode, rawFc) {
    const list = [];
    for (const f of rawFc.features || []) {
      const mCode = String(f.properties.muniCode);
      const compiled = compilePolygons(f.geometry, project);
      const item = {
        prefCode,
        muniCode: mCode,
        props: f.properties,
        path2d: compiled.path2d,
        bbox: compiled.bbox,
        centroid: compiled.center,
      };
      list.push(item);
      state.muniItemByCode.set(mCode, item);
    }
    state.muniItemsByPref.set(prefCode, list);
    rebuildMuniBatch(prefCode);
    return list;
  }

  async function ensurePrefectureMunisLoaded(prefCode) {
    if (state.muniItemsByPref.has(prefCode)) {
      return state.muniItemsByPref.get(prefCode);
    }
    let rawFc = state.rawMuniGeoByPref.get(prefCode);
    if (!rawFc) {
      rawFc = await fetch(`./data/muni/${prefCode}.geojson`).then((r) => r.json());
      state.rawMuniGeoByPref.set(prefCode, rawFc);
    }
    return compileMunicipalitiesForPref(prefCode, rawFc);
  }

  function rebuildActivePins(prefCode) {
    const byMuni = new Map();
    for (const a of getAttractionsByPref(prefCode)) {
      if (!byMuni.has(a.municipalityCode)) byMuni.set(a.municipalityCode, 0);
      byMuni.set(a.municipalityCode, byMuni.get(a.municipalityCode) + 1);
    }
    const pins = [];
    for (const [mCode, count] of byMuni.entries()) {
      const m = state.muniItemByCode.get(mCode);
      if (!m) continue;
      const fullName = formatMuniName(m.props, mCode);
      pins.push({
        muniCode: mCode,
        name: fullName,
        shortLabel: fullName.replace(/^.+市(.+區)$/, "$1"),
        count,
        cx: m.centroid[0],
        cy: m.centroid[1],
      });
    }
    state.activePins = pins;
    if (state.muniItemsByPref.has(prefCode)) {
      rebuildMuniBatch(prefCode);
    }
  }

  /* -------------------- Helpers -------------------- */
  function allAttractions() {
    return [...state.baseAttractions, ...state.customAttractions];
  }

  function getAttractionImages(att) {
    const base = Array.isArray(att.images) ? att.images : [];
    const extra = Array.isArray(state.extraPhotos[att.id]) ? state.extraPhotos[att.id] : [];
    return [...base, ...extra].map(normalizeAssetUrl);
  }

  function getAttractionsByPref(prefCode) {
    return allAttractions().filter((a) => a.prefCode === prefCode);
  }

  function getAttractionsByMuni(muniCode) {
    return allAttractions().filter((a) => a.municipalityCode === muniCode);
  }

  function formatMuniName(props, code) {
    const existing = allAttractions().find((a) => a.municipalityCode === code);
    if (existing && existing.municipalityName) return existing.municipalityName;
    const n3 = (props && props.N03_003) || "";
    const n4 = (props && props.N03_004) || "";
    if (n3 && n3.endsWith("市") && n4) return `${n3}${n4}`;
    return n4 || n3 || code;
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showTooltip(evt, html) {
    el.tooltip.innerHTML = html;
    el.tooltip.classList.remove("hidden");
    moveTooltip(evt);
  }

  function moveTooltip(evt) {
    pendingTooltipEvt = evt;
    if (tooltipRaf) return;
    tooltipRaf = requestAnimationFrame(() => {
      tooltipRaf = 0;
      const e = pendingTooltipEvt;
      if (!e || el.tooltip.classList.contains("hidden")) return;
      const pad = 16;
      const w = el.tooltip.offsetWidth || 200;
      const h = el.tooltip.offsetHeight || 68;
      let x = e.clientX + 16;
      let y = e.clientY - 12;
      if (x + w + pad > window.innerWidth) x = e.clientX - w - 16;
      if (y + h + pad > window.innerHeight) y = window.innerHeight - h - pad;
      if (y < 76) y = 76;
      el.tooltip.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
    });
  }

  function hideTooltip() {
    pendingTooltipEvt = null;
    el.tooltip.classList.add("hidden");
  }

  function updateFavCount() {
    el.favCount.textContent = String(state.favorites.size);
  }

  async function syncFavorites() {
    updateFavCount();
    saveWebStore();
  }

  function toggleFavorite(aid) {
    if (state.favorites.has(aid)) state.favorites.delete(aid);
    else state.favorites.add(aid);
    syncFavorites();
    if (state.mode === "favorites") renderFavoritesDrawer();
    else if (state.mode === "prefecture") renderDrawerCards();
    if (state.activeDetailId === aid) updateDetailFavButton(aid);
  }

  async function pickLocalImages() {
    const input = document.getElementById("web-photo-input");
    if (!input) return [];
    return new Promise((resolve) => {
      input.value = "";
      input.onchange = async () => {
        const files = Array.from(input.files || []).slice(0, 8);
        const urls = [];
        for (const f of files) {
          const dataUrl = await resizeFileToDataUrl(f);
          if (dataUrl) urls.push(dataUrl);
        }
        resolve(urls);
      };
      input.click();
    });
  }

  /* -------------------- Canvas Setup & 60fps Renderer -------------------- */
  function setupCanvas() {
    const rect = el.stage.getBoundingClientRect();
    stageWidth = Math.max(320, Math.round(rect.width || window.innerWidth));
    stageHeight = Math.max(300, Math.round(rect.height || window.innerHeight));
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas = el.canvas;
    canvas.width = Math.round(stageWidth * dpr);
    canvas.height = Math.round(stageHeight * dpr);
    ctx = canvas.getContext("2d", { alpha: false });
  }

  function scheduleRender() {
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(() => {
      renderQueued = false;
      renderFrame();
    });
  }

  function renderFrame() {
    if (!ctx) return;
    const { k, tx, ty } = state.cam;

    // 1. Sea background gradient (screen space)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = ctx.createRadialGradient(
      stageWidth * 0.38, stageHeight * 0.45, 40,
      stageWidth * 0.45, stageHeight * 0.5, Math.max(stageWidth, stageHeight) * 0.78
    );
    bg.addColorStop(0, "#e7f0f5");
    bg.addColorStop(0.7, "#d4e4ee");
    bg.addColorStop(1, "#c4d8e7");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, stageWidth, stageHeight);

    // 2. Map-space transform
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * tx, dpr * ty);
    ctx.lineJoin = "round";

    // Subtle nautical grid
    if (state.graticulePath) {
      ctx.save();
      ctx.strokeStyle = "rgba(36, 71, 110, 0.08)";
      ctx.lineWidth = 0.8 / k;
      ctx.setLineDash([3 / k, 5 / k]);
      ctx.stroke(state.graticulePath);
      ctx.restore();
    }

    const isPrefMode = state.mode === "prefecture" && state.selectedPrefCode;
    const hover = state.hoverTarget;
    const viewMinX = -tx / k;
    const viewMinY = -ty / k;
    const viewMaxX = (stageWidth - tx) / k;
    const viewMaxY = (stageHeight - ty) / k;

    // 3. Draw visible prefectures (frustum-culled!)
    for (let i = 0; i < state.prefItems.length; i++) {
      const item = state.prefItems[i];
      const b = item.bbox;
      if (b[2] < viewMinX || b[0] > viewMaxX || b[3] < viewMinY || b[1] > viewMaxY) continue;

      const isSelected = isPrefMode && item.code === state.selectedPrefCode;
      const isHovered = hover && hover.type === "pref" && hover.code === item.code;

      if (isPrefMode) {
        if (isSelected) {
          ctx.fillStyle = "#faf7f1";
          ctx.fill(item.path2d);
          ctx.strokeStyle = "#24476e";
          ctx.lineWidth = 1.6 / k;
          ctx.stroke(item.path2d);
        } else {
          ctx.fillStyle = isHovered ? "#dcd6c8" : "rgba(231, 227, 218, 0.72)";
          ctx.fill(item.path2d);
          ctx.strokeStyle = isHovered ? "#24476e" : "rgba(255, 255, 255, 0.78)";
          ctx.lineWidth = (isHovered ? 1.4 : 0.8) / k;
          ctx.stroke(item.path2d);
        }
      } else {
        const dimmed = state.activeRegion !== "all" && item.meta.regionKey !== state.activeRegion;
        ctx.globalAlpha = dimmed ? 0.26 : 1;
        ctx.fillStyle = isHovered
          ? (REGION_HOVER_COLORS[item.meta.regionKey] || "#c9c2b5")
          : (REGION_COLORS[item.meta.regionKey] || "#d7d2c8");
        ctx.fill(item.path2d);
        ctx.strokeStyle = isHovered ? "#c84b31" : "rgba(255, 255, 255, 0.92)";
        ctx.lineWidth = (isHovered ? 2.1 : 1.0) / k;
        ctx.stroke(item.path2d);
        ctx.globalAlpha = 1;
      }
    }

    // Re-stroke hovered prefecture on top in nationwide mode so its vermilion border is crisp
    if (!isPrefMode && hover && hover.type === "pref") {
      const hItem = state.prefItemByCode.get(hover.code);
      if (hItem) {
        ctx.strokeStyle = "#c84b31";
        ctx.lineWidth = 2.2 / k;
        ctx.stroke(hItem.path2d);
      }
    }

    // 4. Draw zoomed-in prefecture's sub-administrative districts in just 2 batched Path2D calls!
    if (isPrefMode) {
      const batches = state.muniBatchesByPref.get(state.selectedPrefCode);
      if (batches) {
        ctx.lineWidth = 0.85 / k;
        ctx.fillStyle = "#f6f2e9";
        ctx.strokeStyle = "rgba(36, 71, 110, 0.34)";
        ctx.fill(batches.plainBatch);
        ctx.stroke(batches.plainBatch);

        ctx.fillStyle = "#f7e4cf";
        ctx.strokeStyle = "rgba(200, 75, 49, 0.52)";
        ctx.fill(batches.attBatch);
        ctx.stroke(batches.attBatch);
      }

      const hoverCode = hover && (hover.type === "muni" || hover.type === "pin") ? hover.code : null;
      if (hoverCode && hoverCode !== state.selectedMuniCode) {
        const hMuni = state.muniItemByCode.get(hoverCode);
        if (hMuni && hMuni.prefCode === state.selectedPrefCode) {
          ctx.fillStyle = "#f2c8b8";
          ctx.fill(hMuni.path2d);
          ctx.strokeStyle = "#c84b31";
          ctx.lineWidth = 1.8 / k;
          ctx.stroke(hMuni.path2d);
        }
      }

      if (state.selectedMuniCode) {
        const aMuni = state.muniItemByCode.get(state.selectedMuniCode);
        if (aMuni && aMuni.prefCode === state.selectedPrefCode) {
          ctx.fillStyle = "#e89c88";
          ctx.fill(aMuni.path2d);
          ctx.strokeStyle = "#c84b31";
          ctx.lineWidth = 2.4 / k;
          ctx.stroke(aMuni.path2d);
        }
      }
    }

    // 5. Screen-space crisp labels, pins & Okinawa inset (always razor-sharp!)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (!isPrefMode) {
      // Prefecture labels (scaled with Small/Medium/Large preference)
      const fontSize = Math.min(13.5, Math.max(10, 11 * Math.pow(k, 0.25))) * getActiveFontScale();
      const mapFont = CANVAS_FONT_MAP[getActiveFontTheme()];
      ctx.font = `700 ${fontSize}px ${mapFont}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";

      for (let i = 0; i < state.prefItems.length; i++) {
        const item = state.prefItems[i];
        if (item.code === "47") continue;
        const sx = item.labelPos[0] * k + tx;
        const sy = item.labelPos[1] * k + ty;
        if (sx < -40 || sx > stageWidth + 40 || sy < 50 || sy > stageHeight + 30) continue;
        const dimmed = state.activeRegion !== "all" && item.meta.regionKey !== state.activeRegion;
        ctx.globalAlpha = dimmed ? 0.25 : 0.92;
        ctx.lineWidth = 3;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
        ctx.strokeText(item.shortName, sx, sy);
        ctx.fillStyle = "#1b2d42";
        ctx.fillText(item.shortName, sx, sy);
      }
      ctx.globalAlpha = 1;

      // Okinawa cartographic inset box
      drawOkinawaInset(hover && hover.type === "inset");
    } else {
      // Draw crisp pins & labels for municipalities with attractions
      drawActivePins(k, tx, ty, hover);
    }
  }

  function drawRoundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawOkinawaInset(isHovered) {
    const box = getInsetBox();
    const compact = box.w < 140;
    const dimmed = state.activeRegion !== "all" && state.activeRegion !== "kyushu";
    ctx.save();
    ctx.globalAlpha = dimmed ? 0.3 : 1;

    drawRoundedRect(box.x, box.y, box.w, box.h, compact ? 10 : 12);
    ctx.fillStyle = isHovered ? "rgba(255, 250, 244, 0.96)" : "rgba(229, 240, 247, 0.92)";
    ctx.fill();
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = isHovered ? 1.8 : 1.3;
    ctx.strokeStyle = isHovered ? "#c84b31" : "rgba(36, 71, 110, 0.38)";
    ctx.stroke();
    ctx.setLineDash([]);

    const titleFont = CANVAS_TITLE_FONT_MAP[getActiveFontTheme()];
    const bodyFont = CANVAS_FONT_MAP[getActiveFontTheme()];
    const okiCnt = getAttractionsByPref("47").length;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.font = `700 ${compact ? 11 : 12.5}px ${titleFont}`;
    ctx.fillStyle = "#24476e";
    ctx.fillText(compact ? "沖繩縣" : "沖繩縣 Okinawa", box.x + (compact ? 8 : 12), box.y + (compact ? 17 : 22));

    ctx.font = `500 ${compact ? 9.5 : 10.5}px ${bodyFont}`;
    ctx.fillStyle = "#5b6d82";
    ctx.fillText(compact ? `${okiCnt} 處景點 · 點擊` : `精選 ${okiCnt} 個景點 · 點擊放大`, box.x + (compact ? 8 : 12), box.y + (compact ? 29 : 37));

    if (state.okinawaInsetPath) {
      ctx.fillStyle = isHovered ? REGION_HOVER_COLORS.kyushu : REGION_COLORS.kyushu;
      ctx.fill(state.okinawaInsetPath);
      ctx.strokeStyle = isHovered ? "#c84b31" : "#ffffff";
      ctx.lineWidth = 0.9;
      ctx.stroke(state.okinawaInsetPath);
    }

    ctx.restore();
  }

  function drawActivePins(k, tx, ty, hover) {
    // Draw non-hovered/non-active first, then active/hovered on top
    const ordered = [...state.activePins].sort((a, b) => {
      const aTop = (a.muniCode === state.selectedMuniCode ? 2 : 0) + (hover && hover.code === a.muniCode ? 1 : 0);
      const bTop = (b.muniCode === state.selectedMuniCode ? 2 : 0) + (hover && hover.code === b.muniCode ? 1 : 0);
      return aTop - bTop;
    });

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";

    for (let i = 0; i < ordered.length; i++) {
      const p = ordered[i];
      const sx = p.cx * k + tx;
      const sy = p.cy * k + ty;
      if (sx < -30 || sx > stageWidth + 30 || sy < 50 || sy > stageHeight + 30) continue;

      const isAct = p.muniCode === state.selectedMuniCode;
      const isHov = hover && hover.code === p.muniCode;

      // Outer halo
      ctx.beginPath();
      ctx.arc(sx, sy, isHov || isAct ? 14 : 12, 0, Math.PI * 2);
      ctx.fillStyle = isAct ? "rgba(36, 71, 110, 0.22)" : "rgba(200, 75, 49, 0.22)";
      ctx.fill();

      // Solid dot
      ctx.beginPath();
      ctx.arc(sx, sy, isHov || isAct ? 9.5 : 8.5, 0, Math.PI * 2);
      ctx.fillStyle = isAct ? "#24476e" : isHov ? "#ad3a23" : "#c84b31";
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();

      // Count number
      ctx.font = `800 9.5px "Segoe UI", sans-serif`;
      ctx.fillStyle = "#ffffff";
      ctx.fillText(String(p.count), sx, sy + 0.5);

      // District name label below dot (scaled with Small/Medium/Large preference)
      const mapFont = CANVAS_FONT_MAP[getActiveFontTheme()];
      const lblPx = Math.round(11 * getActiveFontScale() * 10) / 10;
      ctx.font = `700 ${lblPx}px ${mapFont}`;
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.96)";
      ctx.strokeText(p.shortLabel, sx, sy + 19.5 + (getActiveFontScale() - 1) * 6);
      ctx.fillStyle = isAct ? "#24476e" : "#1b2d42";
      ctx.fillText(p.shortLabel, sx, sy + 19.5 + (getActiveFontScale() - 1) * 6);
    }
  }

  /* -------------------- Ultra-Fast O(1) BBox-Pruned Hit Testing -------------------- */
  function pointInBbox(x, y, b) {
    return x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];
  }

  function hitTest(sx, sy) {
    const { k, tx, ty } = state.cam;
    const isPrefMode = state.mode === "prefecture" && state.selectedPrefCode;

    // 1. Okinawa Inset in nationwide mode
    if (!isPrefMode) {
      const box = getInsetBox();
      if (
        sx >= box.x && sx <= box.x + box.w &&
        sy >= box.y && sy <= box.y + box.h
      ) {
        return { type: "inset", code: "47" };
      }
    }

    // 2. Active attraction pins (screen space — generous hit radius for touch & tiny islands!)
    if (isPrefMode) {
      const hitR = isMobileViewport() ? 18 : 14;
      for (let i = state.activePins.length - 1; i >= 0; i--) {
        const p = state.activePins[i];
        const px = p.cx * k + tx;
        const py = p.cy * k + ty;
        const dx = sx - px;
        const dy = sy - py;
        if (dx * dx + dy * dy <= hitR * hitR) {
          return { type: "pin", code: p.muniCode, pin: p };
        }
      }
    }

    // 3. Map-space polygon hit-test (with identity transform so DPR never skews isPointInPath)
    const mx = (sx - tx) / k;
    const my = (sy - ty) / k;
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    if (isPrefMode) {
      const munis = state.muniItemsByPref.get(state.selectedPrefCode) || [];
      for (let i = munis.length - 1; i >= 0; i--) {
        const m = munis[i];
        if (pointInBbox(mx, my, m.bbox) && ctx.isPointInPath(m.path2d, mx, my)) {
          return { type: "muni", code: m.muniCode, muni: m };
        }
      }
    }

    for (let i = state.prefItems.length - 1; i >= 0; i--) {
      const item = state.prefItems[i];
      if (isPrefMode && item.code === state.selectedPrefCode) continue;
      if (pointInBbox(mx, my, item.bbox) && ctx.isPointInPath(item.path2d, mx, my)) {
        return { type: "pref", code: item.code, pref: item };
      }
    }

    return null;
  }

  function sameTarget(a, b) {
    if (a === b) return true;
    if (!a || !b) return false;
    return a.type === b.type && a.code === b.code;
  }

  /* -------------------- Smooth 60fps Camera Controller -------------------- */
  function cancelCameraAnim() {
    if (state.animId) {
      cancelAnimationFrame(state.animId);
      state.animId = 0;
    }
  }

  function animateCameraTo(targetK, targetTx, targetTy, duration = 340) {
    cancelCameraAnim();
    const startK = state.cam.k;
    const startTx = state.cam.tx;
    const startTy = state.cam.ty;

    if (duration <= 0) {
      state.cam.k = targetK;
      state.cam.tx = targetTx;
      state.cam.ty = targetTy;
      scheduleRender();
      return;
    }

    const t0 = performance.now();
    function tick(now) {
      const u = Math.min(1, (now - t0) / duration);
      // Smooth cubic ease-out
      const ease = 1 - Math.pow(1 - u, 3);
      state.cam.k = startK + (targetK - startK) * ease;
      state.cam.tx = startTx + (targetTx - startTx) * ease;
      state.cam.ty = startTy + (targetTy - startTy) * ease;
      renderFrame();
      if (u < 1) {
        state.animId = requestAnimationFrame(tick);
      } else {
        state.animId = 0;
      }
    }
    state.animId = requestAnimationFrame(tick);
  }

  function unionBboxes(bboxes) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const b of bboxes) {
      if (b[0] < minX) minX = b[0];
      if (b[1] < minY) minY = b[1];
      if (b[2] > maxX) maxX = b[2];
      if (b[3] > maxY) maxY = b[3];
    }
    return [minX, minY, maxX, maxY];
  }

  function zoomToBbox(bbox, opts = {}) {
    const drawerOpen = opts.drawerOpen ?? !el.drawer.classList.contains("closed");
    const pad = opts.padding ?? (isMobileViewport() ? 18 : 44);
    const duration = opts.duration ?? 360;

    const dx = Math.max(bbox[2] - bbox[0], 1);
    const dy = Math.max(bbox[3] - bbox[1], 1);
    const cx = (bbox[0] + bbox[2]) / 2;
    const cy = (bbox[1] + bbox[3]) / 2;

    const insets = getViewportInsets(drawerOpen);
    const availW = Math.max(200, stageWidth - insets.right - pad * 2);
    const availH = Math.max(160, stageHeight - insets.top - insets.bottom - pad * 2);
    const scale = Math.max(0.9, Math.min(55, 0.88 / Math.max(dx / availW, dy / availH)));

    const centerX = (stageWidth - insets.right) / 2;
    const centerY = insets.top + (stageHeight - insets.top - insets.bottom) / 2;

    animateCameraTo(scale, centerX - scale * cx, centerY - scale * cy, duration);
  }

  function zoomAroundPoint(factor, sx, sy, animated = false) {
    const nextK = Math.max(0.85, Math.min(65, state.cam.k * factor));
    const ratio = nextK / state.cam.k;
    const nextTx = sx - (sx - state.cam.tx) * ratio;
    const nextTy = sy - (sy - state.cam.ty) * ratio;
    if (animated) {
      animateCameraTo(nextK, nextTx, nextTy, 220);
    } else {
      cancelCameraAnim();
      state.cam.k = nextK;
      state.cam.tx = nextTx;
      state.cam.ty = nextTy;
      scheduleRender();
    }
  }

  function resetToJapanCamera(duration = 340) {
    animateCameraTo(1, 0, 0, duration);
  }

  /* -------------------- Region Filter -------------------- */
  function setRegionFilter(regionKey) {
    state.activeRegion = regionKey;
    document.querySelectorAll(".region-chip").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.region === regionKey);
    });

    if (state.mode !== "japan") return;
    scheduleRender();

    if (regionKey === "all") {
      resetToJapanCamera();
      return;
    }

    const bboxes = state.prefItems
      .filter((p) => p.meta.regionKey === regionKey && p.code !== "47")
      .map((p) => p.mainBbox);
    if (bboxes.length) {
      zoomToBbox(unionBboxes(bboxes), { drawerOpen: false, padding: 80 });
    }
  }

  /* -------------------- Enter Prefecture Zoomed View -------------------- */
  async function selectPrefecture(prefCode, initialMuniCode = null) {
    const pref = state.prefByCode.get(prefCode);
    if (!pref) return;

    state.mode = "prefecture";
    state.selectedPrefCode = prefCode;
    state.selectedMuniCode = initialMuniCode;
    state.includeIslands = false;
    state.showAllInPref = !initialMuniCode;
    state.hoverTarget = null;
    hideTooltip();

    el.app.classList.add("in-subview");
    el.regionBar.classList.add("fade-out");
    el.btnBackJapan.classList.remove("hidden");
    el.btnFavorites.classList.remove("active");
    if (el.searchWrap) el.searchWrap.classList.remove("mobile-open");

    const hasRemoteIslands = Array.isArray(pref.excludeCodesInFit) && pref.excludeCodesInFit.length > 0;
    el.btnToggleIslands.classList.toggle("hidden", !hasRemoteIslands);
    el.btnToggleIslands.querySelector("span").textContent = "含離島全景";

    // Lazy-load ONLY this prefecture's sub-administrative districts (cached in memory)
    await ensurePrefectureMunisLoaded(prefCode);
    if (state.selectedPrefCode !== prefCode) return;

    rebuildActivePins(prefCode);
    openDrawer();
    focusPrefectureCamera(prefCode);
    updateBreadcrumb();
    renderPrefectureDrawer();

    if (initialMuniCode) {
      selectMunicipality(initialMuniCode, { panToMuni: false });
    } else {
      el.mapHintText.textContent = `已放大「${pref.nameZh}」— 點擊地圖上任一子行政區顯示景點字卡（橘色標記代表收錄精選景點）`;
    }
    scheduleRender();
  }

  function focusPrefectureCamera(prefCode, duration = 360) {
    const pref = state.prefByCode.get(prefCode);
    const munis = state.muniItemsByPref.get(prefCode) || [];
    const excl = (!state.includeIslands && pref && pref.excludeCodesInFit)
      ? new Set(pref.excludeCodesInFit)
      : new Set();

    const targetMunis = munis.filter((m) => !excl.has(m.muniCode));
    const list = targetMunis.length ? targetMunis : munis;
    if (!list.length) return;
    zoomToBbox(unionBboxes(list.map((m) => m.bbox)), { drawerOpen: true, padding: 36, duration });
  }

  /* -------------------- Select Sub-Administrative District -------------------- */
  function selectMunicipality(muniCode, opts = { panToMuni: true }) {
    const m = state.muniItemByCode.get(muniCode);
    if (!m) return;

    state.selectedMuniCode = muniCode;
    state.showAllInPref = false;

    if (opts.panToMuni) {
      const b = m.bbox;
      const dx = b[2] - b[0];
      const dy = b[3] - b[1];
      if (dx > 0 && dy > 0) {
        const cx = (b[0] + b[2]) / 2;
        const cy = (b[1] + b[3]) / 2;
        const insets = getViewportInsets(true);
        const availW = Math.max(200, stageWidth - insets.right - 64);
        const availH = Math.max(160, stageHeight - insets.top - insets.bottom - 40);
        const fitK = 0.42 / Math.max(dx / availW, dy / availH);
        const targetK = Math.max(state.cam.k, Math.min(fitK, state.cam.k * 1.6, 48));
        const centerX = (stageWidth - insets.right) / 2;
        const centerY = insets.top + (stageHeight - insets.top - insets.bottom) / 2;
        animateCameraTo(targetK, centerX - targetK * cx, centerY - targetK * cy, 300);
      }
    }

    openDrawer();
    updateBreadcrumb();
    renderDistrictChips();
    renderDrawerCards();
    scheduleRender();

    const mName = formatMuniName(m.props, muniCode);
    el.mapHintText.textContent = `已選取「${mName}」— 點擊右側景點字卡可進入完整說明頁面與相簿`;
  }

  /* -------------------- Return to Nationwide View -------------------- */
  function returnToJapan() {
    state.mode = "japan";
    state.selectedPrefCode = null;
    state.selectedMuniCode = null;
    state.showAllInPref = false;
    state.activePins = [];
    state.hoverTarget = null;
    hideTooltip();

    el.app.classList.remove("in-subview");
    el.regionBar.classList.remove("fade-out");
    el.btnBackJapan.classList.add("hidden");
    el.btnToggleIslands.classList.add("hidden");
    el.btnFavorites.classList.remove("active");
    closeDrawer();

    updateBreadcrumb();
    if (state.activeRegion === "all") {
      resetToJapanCamera();
    } else {
      setRegionFilter(state.activeRegion);
    }

    el.mapHintText.textContent = "點選任一都道府縣放大檢視子行政區，滾輪可自由縮放拖曳";
    scheduleRender();
  }

  /* -------------------- Canvas Pointer, Multi-Touch Pinch & Wheel -------------------- */
  function bindCanvasEvents() {
    canvas.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      cancelCameraAnim();
      canvas.setPointerCapture(e.pointerId);
      state.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (state.activePointers.size === 1) {
        state.dragging = true;
        state.dragMoved = false;
        state.dragStartX = e.clientX;
        state.dragStartY = e.clientY;
        state.dragLastX = e.clientX;
        state.dragLastY = e.clientY;
      } else if (state.activePointers.size === 2) {
        // Begin 2-finger pinch-to-zoom
        state.dragging = false;
        state.dragMoved = true;
        const pts = Array.from(state.activePointers.values());
        state.pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
        state.pinchLastMidX = (pts[0].x + pts[1].x) / 2;
        state.pinchLastMidY = (pts[0].y + pts[1].y) / 2;
        hideTooltip();
      }
    });

    canvas.addEventListener("pointermove", (e) => {
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      if (state.activePointers.has(e.pointerId)) {
        state.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      // 2-finger pinch zoom + midpoint pan
      if (state.activePointers.size >= 2) {
        const pts = Array.from(state.activePointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;

        const panDx = midX - state.pinchLastMidX;
        const panDy = midY - state.pinchLastMidY;
        state.cam.tx += panDx;
        state.cam.ty += panDy;

        const factor = dist / Math.max(state.pinchStartDist, 1);
        state.pinchStartDist = dist;
        state.pinchLastMidX = midX;
        state.pinchLastMidY = midY;
        zoomAroundPoint(factor, midX - rect.left, midY - rect.top, false);
        return;
      }

      if (state.dragging) {
        const dx = e.clientX - state.dragLastX;
        const dy = e.clientY - state.dragLastY;
        state.dragLastX = e.clientX;
        state.dragLastY = e.clientY;

        if (!state.dragMoved) {
          const threshold = e.pointerType === "touch" ? 7 : 4;
          const totalDist = Math.hypot(e.clientX - state.dragStartX, e.clientY - state.dragStartY);
          if (totalDist >= threshold) {
            state.dragMoved = true;
            canvas.classList.add("dragging");
            hideTooltip();
          }
        }

        if (state.dragMoved) {
          state.cam.tx += dx;
          state.cam.ty += dy;
          scheduleRender();
        }
        return;
      }

      // Skip hover tooltips on touch pointers
      if (e.pointerType === "touch") return;

      // Hover hit-testing (only redraw canvas when hovered target changes!)
      const hit = hitTest(sx, sy);
      if (!sameTarget(hit, state.hoverTarget)) {
        state.hoverTarget = hit;
        canvas.classList.toggle("pointer", !!hit);
        if (hit) {
          showTooltip(e, buildTooltipHtml(hit));
        } else {
          hideTooltip();
        }
        scheduleRender();
      } else if (hit) {
        moveTooltip(e);
      }
    });

    function endPointer(e) {
      const wasTracked = state.activePointers.has(e.pointerId);
      state.activePointers.delete(e.pointerId);
      try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}

      if (state.activePointers.size === 1) {
        // Transition smoothly from 2-finger pinch back to 1-finger pan
        const rem = Array.from(state.activePointers.values())[0];
        state.dragging = true;
        state.dragMoved = true;
        state.dragLastX = rem.x;
        state.dragLastY = rem.y;
        return;
      }

      if (!wasTracked && !state.dragging) return;
      const wasDrag = state.dragMoved;
      state.dragging = false;
      state.dragMoved = false;
      canvas.classList.remove("dragging");

      if (!wasDrag && e.type === "pointerup") {
        const rect = canvas.getBoundingClientRect();
        const hit = hitTest(e.clientX - rect.left, e.clientY - rect.top);
        handleCanvasClick(hit);
      }
    }

    canvas.addEventListener("pointerup", endPointer);
    canvas.addEventListener("pointercancel", endPointer);

    canvas.addEventListener("pointerleave", () => {
      if (state.dragging) return;
      if (state.hoverTarget) {
        state.hoverTarget = null;
        canvas.classList.remove("pointer");
        hideTooltip();
        scheduleRender();
      }
    });

    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const factor = Math.exp(-e.deltaY * 0.0018);
      zoomAroundPoint(factor, sx, sy, false);
    }, { passive: false });
  }

  function buildTooltipHtml(hit) {
    if (hit.type === "inset" || hit.type === "pref") {
      const p = state.prefByCode.get(hit.code);
      if (!p) return "";
      const cnt = getAttractionsByPref(p.code).length;
      return `
        <div class="tt-title">${escapeHtml(p.nameZh)} <span class="tt-ja">${escapeHtml(p.nameJa)}</span></div>
        <div class="tt-sub">${escapeHtml(p.tagline)}</div>
        <div class="tt-badge">精選 ${cnt} 個景點 · 點擊放大探索</div>
      `;
    }
    if (hit.type === "pin") {
      return `
        <div class="tt-title">${escapeHtml(hit.pin.name)}</div>
        <div class="tt-badge">★ ${hit.pin.count} 個景點字卡 · 點擊查看</div>
      `;
    }
    if (hit.type === "muni") {
      const name = formatMuniName(hit.muni.props, hit.code);
      const cnt = getAttractionsByMuni(hit.code).length;
      const badge = cnt
        ? `<div class="tt-badge">★ ${cnt} 個景點字卡 · 點擊查看</div>`
        : `<div class="tt-badge muted">點擊探索 / 新增自訂景點</div>`;
      return `<div class="tt-title">${escapeHtml(name)}</div>${badge}`;
    }
    return "";
  }

  function handleCanvasClick(hit) {
    if (!hit) return;
    hideTooltip();
    if (hit.type === "inset" || hit.type === "pref") {
      selectPrefecture(hit.code);
    } else if (hit.type === "pin" || hit.type === "muni") {
      selectMunicipality(hit.code, { panToMuni: true });
    }
  }

  /* -------------------- Breadcrumb -------------------- */
  function updateBreadcrumb() {
    const parts = [];
    parts.push(`<button class="crumb-btn${state.mode === "japan" ? " active" : ""}" data-crumb="japan">全日本 47 都道府縣</button>`);

    if (state.mode === "favorites") {
      parts.push(`<span class="crumb-sep">›</span>`);
      parts.push(`<button class="crumb-btn active">我的收藏景點</button>`);
    } else if (state.selectedPrefCode) {
      const pref = state.prefByCode.get(state.selectedPrefCode);
      parts.push(`<span class="crumb-sep">›</span>`);
      parts.push(`<button class="crumb-btn${!state.selectedMuniCode ? " active" : ""}" data-crumb="pref">${escapeHtml(pref.nameZh)}</button>`);

      if (state.selectedMuniCode) {
        const m = state.muniItemByCode.get(state.selectedMuniCode);
        const mName = m ? formatMuniName(m.props, state.selectedMuniCode) : state.selectedMuniCode;
        parts.push(`<span class="crumb-sep">›</span>`);
        parts.push(`<button class="crumb-btn active">${escapeHtml(mName)}</button>`);
      }
    }

    el.breadcrumb.innerHTML = parts.join("");
    el.breadcrumb.querySelectorAll("[data-crumb='japan']").forEach((b) =>
      b.addEventListener("click", returnToJapan)
    );
    el.breadcrumb.querySelectorAll("[data-crumb='pref']").forEach((b) =>
      b.addEventListener("click", () => {
        if (state.selectedPrefCode) {
          state.selectedMuniCode = null;
          state.showAllInPref = true;
          focusPrefectureCamera(state.selectedPrefCode);
          updateBreadcrumb();
          renderDistrictChips();
          renderDrawerCards();
          scheduleRender();
        }
      })
    );
  }

  /* -------------------- Drawer Rendering (3-State Mobile Sheet) -------------------- */
  function setMobileSheetState(sheetState) {
    el.drawer.classList.remove("peek", "expanded");
    el.app.classList.remove("mobile-sheet-open", "mobile-sheet-peek", "mobile-sheet-expanded");
    if (sheetState === "peek") {
      el.drawer.classList.add("peek");
      el.app.classList.add("mobile-sheet-peek");
      if (el.btnSheetExpand) el.btnSheetExpand.textContent = "展開全部";
      if (el.btnSheetPeek) {
        el.btnSheetPeek.textContent = "展開列表";
        el.btnSheetPeek.classList.add("accent");
      }
    } else if (sheetState === "expanded") {
      el.drawer.classList.add("expanded");
      el.app.classList.add("mobile-sheet-expanded");
      if (el.btnSheetExpand) el.btnSheetExpand.textContent = "恢復半屏";
      if (el.btnSheetPeek) {
        el.btnSheetPeek.textContent = "收合看地圖";
        el.btnSheetPeek.classList.remove("accent");
      }
    } else {
      el.app.classList.add("mobile-sheet-open");
      if (el.btnSheetExpand) el.btnSheetExpand.textContent = "展開全部";
      if (el.btnSheetPeek) {
        el.btnSheetPeek.textContent = "收合看地圖";
        el.btnSheetPeek.classList.remove("accent");
      }
    }
  }

  function openDrawer() {
    el.drawer.classList.remove("closed");
    el.mapHint.classList.add("shifted");
    setMobileSheetState("half");
  }

  function closeDrawer() {
    el.drawer.classList.add("closed");
    el.drawer.classList.remove("peek", "expanded");
    el.mapHint.classList.remove("shifted");
    el.app.classList.remove("mobile-sheet-open", "mobile-sheet-peek", "mobile-sheet-expanded");
  }

  function renderPrefectureDrawer() {
    const pref = state.prefByCode.get(state.selectedPrefCode);
    if (!pref) return;

    el.drawerKicker.textContent = `${pref.region}地區 · 縣廳 ${pref.capital}`;
    el.drawerTitle.textContent = `${pref.nameZh}`;
    el.drawerSubtitle.textContent = pref.tagline;
    el.districtStrip.classList.remove("hidden");

    renderDistrictChips();
    renderDrawerCards();
  }

  function renderDistrictChips() {
    if (!state.selectedPrefCode) return;
    const prefAtts = getAttractionsByPref(state.selectedPrefCode);
    const groups = new Map();
    for (const a of prefAtts) {
      if (!groups.has(a.municipalityCode)) {
        const m = state.muniItemByCode.get(a.municipalityCode);
        groups.set(a.municipalityCode, {
          code: a.municipalityCode,
          name: m ? formatMuniName(m.props, a.municipalityCode) : a.municipalityName,
          count: 0,
        });
      }
      groups.get(a.municipalityCode).count += 1;
    }

    el.btnShowAllPref.textContent = state.selectedMuniCode ? `檢視全縣 (${prefAtts.length})` : `全縣共 ${prefAtts.length} 處`;

    el.districtChips.innerHTML = Array.from(groups.values())
      .map(
        (g) => `
          <button class="dist-chip${g.code === state.selectedMuniCode ? " active" : ""}" data-muni="${g.code}">
            ${escapeHtml(g.name)}<span class="cnt">(${g.count})</span>
          </button>
        `
      )
      .join("");

    el.districtChips.querySelectorAll(".dist-chip").forEach((btn) => {
      btn.addEventListener("click", () => selectMunicipality(btn.dataset.muni, { panToMuni: true }));
    });
  }

  function renderDrawerCards() {
    if (!state.selectedPrefCode) return;
    el.drawerBody.scrollTop = 0;
    if (el.drawerScrollWrap) el.drawerScrollWrap.scrollTop = 0;
    const pref = state.prefByCode.get(state.selectedPrefCode);

    if (state.selectedMuniCode) {
      const m = state.muniItemByCode.get(state.selectedMuniCode);
      const mName = m ? formatMuniName(m.props, state.selectedMuniCode) : state.selectedMuniCode;
      const list = getAttractionsByMuni(state.selectedMuniCode);

      if (!list.length) {
        el.drawerBody.innerHTML = `
          <div class="guide-card">
            <div class="guide-icon">🗺️</div>
            <h4>「${escapeHtml(mName)}」目前尚未收錄預設景點</h4>
            <p>您可以點選地圖上有橘色標記的子行政區瀏覽精選景點，或立即新增您私藏的旅遊景點與相片到此行政區！</p>
            <button class="primary-btn" id="btn-empty-add">＋ 新增景點至 ${escapeHtml(mName)}</button>
          </div>
        `;
        document.getElementById("btn-empty-add").addEventListener("click", () =>
          openCustomModal(state.selectedPrefCode, state.selectedMuniCode, mName)
        );
        return;
      }

      el.drawerBody.innerHTML = `
        <div class="drawer-section-bar">
          <h3>📍 ${escapeHtml(mName)} 景點字卡（${list.length}）</h3>
          <button class="small-action-btn" id="btn-muni-add">＋ 新增景點</button>
        </div>
        ${list.map((a) => buildCardHtml(a)).join("")}
      `;

      document.getElementById("btn-muni-add").addEventListener("click", () =>
        openCustomModal(state.selectedPrefCode, state.selectedMuniCode, mName)
      );
      bindCardEvents(el.drawerBody);
    } else {
      const list = getAttractionsByPref(state.selectedPrefCode);
      el.drawerBody.innerHTML = `
        <div class="drawer-section-bar">
          <h3>✨ ${escapeHtml(pref.nameZh)} 全縣精選景點（${list.length}）</h3>
        </div>
        <p style="font-size:12.5px;color:var(--ink-muted);margin-top:-6px;line-height:1.5;">
          點選左側地圖上任一子行政區可篩選該區景點字卡，或直接點選下方任一字卡瀏覽完整景點說明與相簿。
        </p>
        ${list.map((a) => buildCardHtml(a)).join("")}
      `;
      bindCardEvents(el.drawerBody);
    }
  }

  function renderFavoritesDrawer() {
    state.mode = "favorites";
    el.app.classList.add("in-subview");
    el.btnFavorites.classList.add("active");
    el.drawerKicker.textContent = "MY TRAVEL WISHLIST";
    el.drawerTitle.textContent = "我的收藏景點";
    el.drawerSubtitle.textContent = `已收藏 ${state.favorites.size} 個日本必訪景點`;
    el.districtStrip.classList.add("hidden");
    openDrawer();
    updateBreadcrumb();

    const favList = allAttractions().filter((a) => state.favorites.has(a.id));
    if (!favList.length) {
      el.drawerBody.innerHTML = `
        <div class="guide-card">
          <div class="guide-icon">❤️</div>
          <h4>尚未收藏任何景點</h4>
          <p>在地圖中探索各都道府縣與子行政區，點擊景點字卡上的愛心即可加入您的專屬日本旅行清單！</p>
        </div>
      `;
      return;
    }

    el.drawerBody.innerHTML = favList.map((a) => buildCardHtml(a, true)).join("");
    bindCardEvents(el.drawerBody);
  }

  function buildCardHtml(att, showPref = false) {
    const imgs = getAttractionImages(att);
    const cover = imgs[0];
    const isFav = state.favorites.has(att.id);
    const pref = state.prefByCode.get(att.prefCode);
    const locLabel = showPref && pref ? `${pref.nameZh} · ${att.municipalityName}` : att.municipalityName;

    return `
      <div class="attraction-card" data-aid="${escapeHtml(att.id)}">
        <div class="card-media">
          ${cover ? `<img src="${escapeHtml(cover)}" alt="${escapeHtml(att.name)}" loading="lazy" decoding="async" />` : `<div class="card-placeholder">🗾</div>`}
          <div class="card-top-badges">
            <span class="cat-badge">${escapeHtml(att.category)}</span>
            <button class="card-fav-btn${isFav ? " active" : ""}" data-fav-aid="${escapeHtml(att.id)}" title="${isFav ? "取消收藏" : "加入收藏"}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M12 21s-7-4.5-9.5-9C.8 8.7 2.8 5 6.5 5c2.1 0 3.7 1.1 4.5 2.5C11.8 6.1 13.4 5 15.5 5 19.2 5 21.2 8.7 19.5 12c-2.5 4.5-7.5 9-7.5 9z"></path>
              </svg>
            </button>
          </div>
          <span class="card-photo-count">📷 ${imgs.length} 張相片</span>
        </div>
        <div class="card-body">
          <div class="card-loc">${escapeHtml(locLabel)}</div>
          <h4 class="card-title">${escapeHtml(att.name)}</h4>
          <div class="card-ja">${escapeHtml(att.nameJa)}</div>
          <p class="card-tagline">${escapeHtml(att.tagline)}</p>
          <div class="card-footer-cta">
            <span>查看完整說明與其他圖片</span>
            <span>→</span>
          </div>
        </div>
      </div>
    `;
  }

  function bindCardEvents(container) {
    container.querySelectorAll(".attraction-card").forEach((card) => {
      card.addEventListener("click", () => openAttractionDetail(card.dataset.aid));
    });
    container.querySelectorAll(".card-fav-btn").forEach((btn) => {
      btn.addEventListener("click", (evt) => {
        evt.stopPropagation();
        toggleFavorite(btn.dataset.favAid);
      });
    });
  }

  /* -------------------- Attraction Detail Page -------------------- */
  function openAttractionDetail(aid) {
    const att = allAttractions().find((a) => a.id === aid);
    if (!att) return;

    state.activeDetailId = aid;
    const pref = state.prefByCode.get(att.prefCode);
    const imgs = getAttractionImages(att);

    el.detailLocation.textContent = `${pref ? pref.nameZh : ""} › ${att.municipalityName}`;
    el.detailCategory.textContent = att.category;
    el.detailName.textContent = att.name;
    el.detailNameJa.textContent = att.nameJa;

    if (imgs.length) {
      el.detailHeroImg.src = imgs[0];
      el.detailHeroImg.alt = att.name;
      el.detailHeroImg.style.display = "block";
      el.btnHeroLightbox.classList.remove("hidden");
    } else {
      el.detailHeroImg.style.display = "none";
      el.btnHeroLightbox.classList.add("hidden");
    }

    const paras = String(att.description || "").split(/\n+/).filter(Boolean);
    el.detailDescription.innerHTML = paras.map((p) => `<p>${escapeHtml(p)}</p>`).join("");

    const hl = Array.isArray(att.highlights) ? att.highlights : [];
    if (hl.length) {
      el.detailHighlightsSection.classList.remove("hidden");
      el.detailHighlights.innerHTML = hl.map((h) => `<li>${escapeHtml(h)}</li>`).join("");
    } else {
      el.detailHighlightsSection.classList.add("hidden");
    }

    el.detailAccess.textContent = att.access || "依當地交通資訊";
    el.detailSeason.textContent = att.bestSeason || "四季皆宜";
    el.detailHours.textContent = att.hours || "依現場公告";

    renderDetailGallery(att, imgs);
    updateDetailFavButton(aid);
    el.btnDetailDelete.classList.toggle("hidden", !att.isCustom);

    el.detailBackdrop.classList.remove("hidden");
    el.detailScroll.scrollTop = 0;
  }

  function renderDetailGallery(att, imgs) {
    if (!imgs.length) {
      el.detailGalleryCount.textContent = "尚無相片";
      el.detailGallery.innerHTML = `<p style="color:var(--ink-muted);font-size:13px;">點擊右上角「＋ 新增我的相片」可從電腦匯入景點圖片。</p>`;
      return;
    }

    const otherCount = Math.max(0, imgs.length - 1);
    el.detailGalleryCount.textContent = `共 ${imgs.length} 張相片（含 ${otherCount} 張其他視角圖片，點擊可放大）`;

    el.detailGallery.innerHTML = imgs
      .map(
        (src, idx) => `
          <div class="gallery-tile" data-idx="${idx}">
            <img src="${escapeHtml(src)}" alt="${escapeHtml(att.name)} 實景圖 ${idx + 1}" loading="lazy" decoding="async" />
            <span class="gallery-tile-index">${idx === 0 ? "封面主圖" : `實景圖 ${idx + 1}`}</span>
          </div>
        `
      )
      .join("");

    el.detailGallery.querySelectorAll(".gallery-tile").forEach((tile) => {
      tile.addEventListener("click", () => openLightbox(imgs, att.name, Number(tile.dataset.idx)));
    });
  }

  function updateDetailFavButton(aid) {
    const isFav = state.favorites.has(aid);
    el.btnDetailFav.classList.toggle("fav-active", isFav);
    el.btnDetailFav.querySelector("span").textContent = isFav ? "已收藏" : "收藏景點";
  }

  function closeAttractionDetail() {
    state.activeDetailId = null;
    el.detailBackdrop.classList.add("hidden");
  }

  /* -------------------- Lightbox -------------------- */
  function openLightbox(images, title, startIndex = 0) {
    if (!images.length) return;
    state.lbImages = images;
    state.lbTitle = title;
    state.lbIndex = Math.max(0, Math.min(startIndex, images.length - 1));
    renderLightbox();
    el.lightbox.classList.remove("hidden");
  }

  function renderLightbox() {
    el.lbImg.src = state.lbImages[state.lbIndex];
    el.lbImg.alt = state.lbTitle;
    el.lbTitle.textContent = state.lbTitle;
    el.lbCounter.textContent = `${state.lbIndex + 1} / ${state.lbImages.length}`;

    el.lbThumbs.innerHTML = state.lbImages
      .map((u, i) => `<img class="lb-thumb${i === state.lbIndex ? " active" : ""}" src="${escapeHtml(u)}" data-idx="${i}" alt="" />`)
      .join("");

    el.lbThumbs.querySelectorAll(".lb-thumb").forEach((img) => {
      img.addEventListener("click", () => {
        state.lbIndex = Number(img.dataset.idx);
        renderLightbox();
      });
    });
  }

  function stepLightbox(delta) {
    if (!state.lbImages.length) return;
    state.lbIndex = (state.lbIndex + delta + state.lbImages.length) % state.lbImages.length;
    renderLightbox();
  }

  function closeLightbox() {
    el.lightbox.classList.add("hidden");
  }

  /* -------------------- Custom Attraction Modal -------------------- */
  function openCustomModal(prefCode, muniCode, muniName) {
    const pref = state.prefByCode.get(prefCode);
    state.cfTargetPref = prefCode;
    state.cfTargetMuni = muniCode;
    state.cfTargetMuniName = muniName;
    state.cfPhotos = [];

    el.customLocation.textContent = `${pref ? pref.nameZh : ""} › ${muniName}`;
    el.customForm.reset();
    renderCfPhotoPreview();
    el.customBackdrop.classList.remove("hidden");
    setTimeout(() => el.cfName.focus(), 50);
  }

  function renderCfPhotoPreview() {
    if (!state.cfPhotos.length) {
      el.cfPhotoPreview.innerHTML = `<span class="muted-hint">尚未選擇圖片（可選填，亦可稍後再新增）</span>`;
      return;
    }
    el.cfPhotoPreview.innerHTML = state.cfPhotos.map((u) => `<img src="${escapeHtml(u)}" alt="" />`).join("");
  }

  function closeCustomModal() {
    el.customBackdrop.classList.add("hidden");
  }

  /* -------------------- Search -------------------- */
  function renderSearchDropdown(rawQuery) {
    const q = rawQuery.trim().toLowerCase();
    el.searchClear.classList.toggle("hidden", !q);
    if (!q) {
      el.searchDropdown.classList.add("hidden");
      return;
    }

    const prefHits = state.prefectures
      .filter(
        (p) =>
          p.nameZh.toLowerCase().includes(q) ||
          p.nameJa.toLowerCase().includes(q) ||
          p.romaji.toLowerCase().includes(q) ||
          p.region.toLowerCase().includes(q)
      )
      .slice(0, 5);

    const attHits = allAttractions()
      .filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          a.nameJa.toLowerCase().includes(q) ||
          a.municipalityName.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q) ||
          a.tagline.toLowerCase().includes(q)
      )
      .slice(0, 8);

    if (!prefHits.length && !attHits.length) {
      el.searchDropdown.innerHTML = `<div class="search-empty">找不到符合「${escapeHtml(rawQuery)}」的縣市或景點</div>`;
      el.searchDropdown.classList.remove("hidden");
      return;
    }

    const html = [];
    if (prefHits.length) {
      html.push(`<div class="search-group-title">都道府縣</div>`);
      for (const p of prefHits) {
        const cnt = getAttractionsByPref(p.code).length;
        html.push(`
          <button class="search-item" data-search-pref="${p.code}">
            <div class="search-badge-pref">${escapeHtml(p.region.slice(0, 2))}</div>
            <div class="search-item-info">
              <div class="search-item-title">${escapeHtml(p.nameZh)} <span style="opacity:.6;font-weight:400">${escapeHtml(p.nameJa)}</span></div>
              <div class="search-item-sub">${escapeHtml(p.tagline)} · ${cnt} 處景點</div>
            </div>
          </button>
        `);
      }
    }

    if (attHits.length) {
      html.push(`<div class="search-group-title">景點</div>`);
      for (const a of attHits) {
        const pref = state.prefByCode.get(a.prefCode);
        const imgs = getAttractionImages(a);
        const thumb = imgs[0]
          ? `<img class="search-thumb" src="${escapeHtml(imgs[0])}" alt="" />`
          : `<div class="search-badge-pref">🗾</div>`;
        html.push(`
          <button class="search-item" data-search-att="${escapeHtml(a.id)}">
            ${thumb}
            <div class="search-item-info">
              <div class="search-item-title">${escapeHtml(a.name)}</div>
              <div class="search-item-sub">${escapeHtml(pref ? pref.nameZh : "")} › ${escapeHtml(a.municipalityName)} · ${escapeHtml(a.category)}</div>
            </div>
          </button>
        `);
      }
    }

    el.searchDropdown.innerHTML = html.join("");
    el.searchDropdown.classList.remove("hidden");

    el.searchDropdown.querySelectorAll("[data-search-pref]").forEach((btn) => {
      btn.addEventListener("click", () => {
        el.searchDropdown.classList.add("hidden");
        if (el.searchWrap) el.searchWrap.classList.remove("mobile-open");
        if (el.btnMobileSearch) el.btnMobileSearch.classList.remove("active");
        selectPrefecture(btn.dataset.searchPref);
      });
    });
    el.searchDropdown.querySelectorAll("[data-search-att]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        el.searchDropdown.classList.add("hidden");
        if (el.searchWrap) el.searchWrap.classList.remove("mobile-open");
        if (el.btnMobileSearch) el.btnMobileSearch.classList.remove("active");
        const att = allAttractions().find((a) => a.id === btn.dataset.searchAtt);
        if (att) {
          await selectPrefecture(att.prefCode, att.municipalityCode);
          openAttractionDetail(att.id);
        }
      });
    });
  }

  /* -------------------- Event Listeners -------------------- */
  function bindEvents() {
    bindCanvasEvents();

    el.btnHome.addEventListener("click", returnToJapan);
    el.btnBackJapan.addEventListener("click", returnToJapan);
    if (el.fontSelect) {
      el.fontSelect.addEventListener("change", (e) => applyFontTheme(e.target.value));
    }
    document.querySelectorAll(".size-btn").forEach((btn) => {
      btn.addEventListener("click", () => applyFontSize(btn.dataset.size));
    });
    document.querySelectorAll(".font-opt").forEach((btn) => {
      btn.addEventListener("click", () => applyFontTheme(btn.dataset.fontOpt));
    });
    if (el.btnMobileTypo && el.typoPopover) {
      el.btnMobileTypo.addEventListener("click", (e) => {
        e.stopPropagation();
        const willOpen = el.typoPopover.classList.contains("hidden");
        el.typoPopover.classList.toggle("hidden", !willOpen);
        el.btnMobileTypo.classList.toggle("active", willOpen);
      });
    }
    if (el.btnMobileSearch && el.searchWrap) {
      el.btnMobileSearch.addEventListener("click", () => {
        const opened = el.searchWrap.classList.toggle("mobile-open");
        el.btnMobileSearch.classList.toggle("active", opened);
        if (opened) setTimeout(() => el.searchInput.focus(), 40);
        else el.searchDropdown.classList.add("hidden");
      });
    }
    if (el.btnSheetExpand) {
      el.btnSheetExpand.addEventListener("click", (e) => {
        e.stopPropagation();
        const isExp = el.drawer.classList.contains("expanded");
        setMobileSheetState(isExp ? "half" : "expanded");
        if (isExp && state.mode === "prefecture" && state.selectedPrefCode) {
          focusPrefectureCamera(state.selectedPrefCode, 260);
        }
      });
    }
    if (el.btnSheetPeek) {
      el.btnSheetPeek.addEventListener("click", (e) => {
        e.stopPropagation();
        const isPeek = el.drawer.classList.contains("peek");
        setMobileSheetState(isPeek ? "half" : "peek");
        if (state.mode === "prefecture" && state.selectedPrefCode) {
          focusPrefectureCamera(state.selectedPrefCode, 260);
        }
      });
    }
    if (el.mobileSheetBar) {
      let sheetTouchStartY = 0;
      el.mobileSheetBar.addEventListener("pointerdown", (e) => {
        if (e.target.closest("button")) return;
        sheetTouchStartY = e.clientY;
      });
      el.mobileSheetBar.addEventListener("pointerup", (e) => {
        if (e.target.closest("button")) return;
        const dy = e.clientY - sheetTouchStartY;
        const isPeek = el.drawer.classList.contains("peek");
        const isExp = el.drawer.classList.contains("expanded");
        if (dy < -24) {
          // Swipe up -> expand
          setMobileSheetState(isPeek ? "half" : "expanded");
        } else if (dy > 24) {
          // Swipe down -> collapse step
          setMobileSheetState(isExp ? "half" : "peek");
          if (state.mode === "prefecture" && state.selectedPrefCode) {
            focusPrefectureCamera(state.selectedPrefCode, 260);
          }
        } else {
          // Simple tap on drag handle cycles half <-> expanded
          setMobileSheetState(isPeek ? "half" : isExp ? "half" : "expanded");
        }
      });
    }

    el.btnToggleIslands.addEventListener("click", () => {
      if (!state.selectedPrefCode) return;
      state.includeIslands = !state.includeIslands;
      el.btnToggleIslands.querySelector("span").textContent = state.includeIslands ? "聚焦本島區域" : "含離島全景";
      focusPrefectureCamera(state.selectedPrefCode);
    });

    el.btnZoomIn.addEventListener("click", () => {
      const insets = getViewportInsets(!el.drawer.classList.contains("closed"));
      zoomAroundPoint(1.45, (stageWidth - insets.right) / 2, insets.top + (stageHeight - insets.top - insets.bottom) / 2, true);
    });
    el.btnZoomOut.addEventListener("click", () => {
      const insets = getViewportInsets(!el.drawer.classList.contains("closed"));
      zoomAroundPoint(0.68, (stageWidth - insets.right) / 2, insets.top + (stageHeight - insets.top - insets.bottom) / 2, true);
    });
    el.btnZoomReset.addEventListener("click", () => {
      if (state.mode === "prefecture" && state.selectedPrefCode) {
        focusPrefectureCamera(state.selectedPrefCode);
      } else {
        setRegionFilter("all");
      }
    });

    document.querySelectorAll(".region-chip").forEach((btn) => {
      btn.addEventListener("click", () => setRegionFilter(btn.dataset.region));
    });

    el.btnDrawerClose.addEventListener("click", () => {
      if (state.mode === "favorites") {
        if (state.selectedPrefCode) {
          state.mode = "prefecture";
          el.btnFavorites.classList.remove("active");
          renderPrefectureDrawer();
          updateBreadcrumb();
          scheduleRender();
        } else {
          returnToJapan();
        }
      } else {
        closeDrawer();
      }
    });

    el.btnShowAllPref.addEventListener("click", () => {
      if (!state.selectedPrefCode) return;
      state.selectedMuniCode = null;
      state.showAllInPref = true;
      focusPrefectureCamera(state.selectedPrefCode);
      updateBreadcrumb();
      renderDistrictChips();
      renderDrawerCards();
      scheduleRender();
    });

    el.btnFavorites.addEventListener("click", () => {
      if (state.mode === "favorites") {
        if (state.selectedPrefCode) {
          state.mode = "prefecture";
          el.btnFavorites.classList.remove("active");
          renderPrefectureDrawer();
          updateBreadcrumb();
          scheduleRender();
        } else {
          returnToJapan();
        }
      } else {
        renderFavoritesDrawer();
      }
    });

    // Search
    el.searchInput.addEventListener("input", (e) => renderSearchDropdown(e.target.value));
    el.searchInput.addEventListener("focus", (e) => {
      if (e.target.value.trim()) renderSearchDropdown(e.target.value);
    });
    el.searchClear.addEventListener("click", () => {
      el.searchInput.value = "";
      renderSearchDropdown("");
      el.searchInput.focus();
    });
    document.addEventListener("click", (e) => {
      if (!e.target.closest(".search-wrap")) el.searchDropdown.classList.add("hidden");
      if (el.typoPopover && !e.target.closest("#mobile-typo-wrap")) {
        el.typoPopover.classList.add("hidden");
        if (el.btnMobileTypo) el.btnMobileTypo.classList.remove("active");
      }
    });

    // Detail Modal
    el.btnDetailClose.addEventListener("click", closeAttractionDetail);
    el.detailBackdrop.addEventListener("click", (e) => {
      if (e.target === el.detailBackdrop) closeAttractionDetail();
    });
    el.btnDetailFav.addEventListener("click", () => {
      if (state.activeDetailId) toggleFavorite(state.activeDetailId);
    });
    el.detailHero.addEventListener("click", () => {
      if (!state.activeDetailId) return;
      const att = allAttractions().find((a) => a.id === state.activeDetailId);
      if (att) {
        const imgs = getAttractionImages(att);
        if (imgs.length) openLightbox(imgs, att.name, 0);
      }
    });
    el.btnDetailAddPhoto.addEventListener("click", async () => {
      if (!state.activeDetailId) return;
      const picked = await pickLocalImages();
      if (!picked.length) return;
      const cur = state.extraPhotos[state.activeDetailId] || [];
      state.extraPhotos[state.activeDetailId] = [...cur, ...picked];
      saveWebStore();
      openAttractionDetail(state.activeDetailId);
      if (state.mode === "prefecture") renderDrawerCards();
    });
    el.btnDetailDelete.addEventListener("click", async () => {
      const aid = state.activeDetailId;
      if (!aid) return;
      if (!confirm("確定要刪除這個自訂景點嗎？")) return;
      state.customAttractions = state.customAttractions.filter((a) => a.id !== aid);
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
    });

    // Lightbox
    el.lbClose.addEventListener("click", closeLightbox);
    el.lbPrev.addEventListener("click", () => stepLightbox(-1));
    el.lbNext.addEventListener("click", () => stepLightbox(1));
    el.lightbox.addEventListener("click", (e) => {
      if (e.target === el.lightbox) closeLightbox();
    });

    // Custom Attraction Modal
    el.btnCustomClose.addEventListener("click", closeCustomModal);
    el.btnCustomCancel.addEventListener("click", closeCustomModal);
    el.customBackdrop.addEventListener("click", (e) => {
      if (e.target === el.customBackdrop) closeCustomModal();
    });
    el.btnCfPickPhotos.addEventListener("click", async () => {
      const picked = await pickLocalImages();
      if (picked.length) {
        state.cfPhotos.push(...picked);
        renderCfPhotoPreview();
      }
    });
    el.customForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = el.cfName.value.trim();
      if (!name) return;
      const newItem = {
        id: `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        prefCode: state.cfTargetPref,
        municipalityCode: state.cfTargetMuni,
        municipalityName: state.cfTargetMuniName,
        name,
        nameJa: el.cfNameJa.value.trim() || name,
        category: el.cfCategory.value || "自訂景點",
        tagline: el.cfTagline.value.trim() || "使用者自訂收錄景點",
        description: el.cfDescription.value.trim() || "尚未填寫詳細介紹。",
        highlights: [],
        access: el.cfAccess.value.trim() || "請依當地交通資訊為主",
        bestSeason: "四季皆宜",
        hours: el.cfHours.value.trim() || "依現場公告",
        images: [...state.cfPhotos],
        isCustom: true,
      };
      state.customAttractions.push(newItem);
      saveWebStore();
      closeCustomModal();
      if (state.selectedPrefCode) {
        rebuildActivePins(state.selectedPrefCode);
        renderDistrictChips();
        renderDrawerCards();
        scheduleRender();
      }
    });

    // Keyboard Shortcuts
    document.addEventListener("keydown", (e) => {
      if (!el.lightbox.classList.contains("hidden")) {
        if (e.key === "Escape") closeLightbox();
        else if (e.key === "ArrowLeft") stepLightbox(-1);
        else if (e.key === "ArrowRight") stepLightbox(1);
        return;
      }
      if (!el.customBackdrop.classList.contains("hidden")) {
        if (e.key === "Escape") closeCustomModal();
        return;
      }
      if (!el.detailBackdrop.classList.contains("hidden")) {
        if (e.key === "Escape") closeAttractionDetail();
        return;
      }
      if (e.key === "Escape" && state.mode !== "japan") {
        returnToJapan();
      }
    });

    // Responsive Resize
    let resizeTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (!state.rawPrefGeo) return;
        setupCanvas();
        computeProjection(state.rawPrefGeo);
        compileAllPrefectures();
        if (state.mode === "prefecture" && state.selectedPrefCode) {
          focusPrefectureCamera(state.selectedPrefCode, 0);
        } else {
          state.cam = { k: 1, tx: 0, ty: 0 };
          renderFrame();
        }
      }, 150);
    });
  }

  /* -------------------- Bootstrap -------------------- */
  async function init() {
    try {
      const [prefGeo, prefs, attractions, userStore] = await Promise.all([
        fetch("./data/prefectures_light.geojson").then((r) => r.json()),
        fetch("./data/prefectures.json?v=1797599369").then((r) => r.json()),
        fetch("./data/attractions.json?v=1797599369").then((r) => r.json()),
        Promise.resolve(loadWebStore()),
      ]);

      state.rawPrefGeo = prefGeo;
      state.prefectures = prefs;
      prefs.forEach((p) => state.prefByCode.set(p.code, p));
      state.baseAttractions = attractions;
      state.customAttractions = userStore.customAttractions || [];
      state.favorites = new Set(userStore.favorites || []);
      state.extraPhotos = userStore.extraPhotos || {};
      updateFavCount();

      let savedFont = "editorial";
      let savedSize = "md";
      try {
        savedFont = localStorage.getItem("japanmap_font") || "editorial";
        savedSize = localStorage.getItem("japanmap_font_size") || "md";
      } catch (_) {}
      applyFontTheme(savedFont);
      applyFontSize(savedSize);

      setupCanvas();
      computeProjection(prefGeo);
      compileAllPrefectures();
      renderFrame();
      bindEvents();

      // Re-render Canvas cleanly once offline webfonts finish loading
      if (document.fonts) {
        document.fonts.ready.then(() => scheduleRender());
        document.fonts.addEventListener("loadingdone", () => scheduleRender());
      }

      // Expose light helper for diagnostics/testing
      window.__japanMap = {
        getState: () => ({
          mode: state.mode,
          pref: state.selectedPrefCode,
          muni: state.selectedMuniCode,
          cam: { ...state.cam },
          prefCount: state.prefItems.length,
          pinCount: state.activePins.length,
        }),
        selectPrefecture,
        selectMunicipality,
        returnToJapan,
        renderFrame,
      };

      el.loading.classList.add("done");
      setTimeout(() => el.loading.classList.add("hidden"), 200);
    } catch (err) {
      console.error("Initialization error:", err);
      el.loading.innerHTML = `<div class="loading-card"><p style="color:#c84b31">地圖資料載入失敗：${escapeHtml(err.message)}</p></div>`;
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
