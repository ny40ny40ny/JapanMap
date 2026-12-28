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
    appMode: "attractions", // 'attractions' | 'railway'
    showSpotsLayer: true,
    showRailsLayer: true,
    showAirportsLayer: true,
    rawAirports: [],
    compiledAirports: [],
    airportByIata: new Map(),
    selectedAirportIata: null,
    airportWikiCache: new Map(),
    mode: "japan", // 'japan' | 'prefecture' | 'favorites' | 'groups'
    activeRegion: "all",
    selectedPrefCode: null,
    selectedPrefCodes: new Set(),
    selectedMuniCode: null,
    selectedMuniCodes: new Set(),
    selectedRegionStationIdx: null,
    districtClipCache: null,
    includeIslands: false,
    showAllInPref: false,
    activeDetailId: null,

    // Railway Mode data & state (lazy-loaded on first switch to railway mode)
    railLoaded: false,
    railLoading: false,
    stationWikiCache: new Map(),
    rawRailMeta: null,
    rawRailLines: [],
    rawRailStations: [],
    railTrainTypes: {},
    railCompiledLines: [],
    railCompiledById: new Map(),
    railCompiledStations: [],
    railStationIdxByKey: new Map(),
    railBatches: [],
    railStationGrid: null,
    railLineGrid: null,
    railListLimit: 40,
    activeRailCat: "all",
    railRegionFilter: "all",
    railSubTypeFilter: "all", // 'all' | 'streetcar' | 'monorail' | 'cable' | 'agt'
    railOpFilter: "all",
    railOnlyWithAtts: false,
    railOnlyInView: false,
    railSortBy: "default", // 'default' | 'stns-desc' | 'stns-asc' | 'km-desc' | 'km-asc' | 'atts-desc' | 'name-asc'
    selectedRailLineId: null,
    selectedRailLineIds: new Set(),
    selectedRailStationIdx: null,
    railDrawerTab: "stations", // 'stations' | 'nearby'
    railFilterText: "",

    // Performance caches & interaction fast-path
    interacting: false,
    interactTimer: 0,
    stnHoverScales: new Map(), // "type:id" -> smooth 0..1 hover scale
    stnHoverRaf: 0,
    attCacheAll: null,
    attCacheById: null,
    attCacheByPref: null,
    attCacheByMuni: null,
    attCacheVer: 0,
    groupsCacheVer: 0,
    activePinsVer: 0,
    pinClusterCache: null,
    railSpotsCache: null,
    groupMapItemsCache: null,
    renderedLabelBoxes: [],
    labelWidthCache: new Map(),
    groupCountByAttId: new Map(),

    // Railway Route Planner state (pure network routing — no fake times/fares)
    railGraph: null,
    railRouteMode: false,
    routeOriginIdx: null,
    routeDestIdx: null,
    routeVariants: [], // [{ key, legs, totalStops, transfers, totalKm, bbox, legPaths }]
    routeActiveVariant: 0,
    routeExpandedLegs: new Set(),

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

    // Auth & Personal Groups state
    user: null,
    groups: [],
    selectedGroupId: null,
    activeGroupMapFilterId: null,
    editingGroupId: null,
    editingGroupColor: "#c0392b",
    pickerAttractionId: null,
    pickerStationKey: null,
    pickerStationName: "",
    pickerBatchMode: false,
    batchSelectedSpots: new Set(),
    batchSelectedStations: new Set(),
    pendingBatchPickerAfterSignIn: false,

    // Exact GPS Picker (Custom Attraction) & Freehand Lasso Region Draw
    pickingGpsForCustom: false,
    lassoMode: false,
    lassoDrawing: false,
    lassoPoints: [],
    lassoPath2d: null,
    lassoBbox: null,
    lassoTab: "spots", // 'spots' | 'lines' | 'stations'
    lassoResults: null, // { spots: [], lines: [], stations: [] }
    pendingGroupAttractionId: null,
    pendingGroupStationKey: null,
    pendingGroupStationName: "",
    pendingOpenGroupsAfterSignIn: false,
    pendingOpenFeedbackAfterSignIn: false,
    pendingSaveSharedTripAfterSignIn: false,
    pendingCustomTarget: null,
    sharedTrip: null, // { id: '__shared__', name, note, author, color, attractionIds, stationIds, customSpots }
    mergedCloudFavsUid: null,

    // Community Attractions (Per-Prefecture Lazy Loaded + Cached)
    communityByPref: new Map(),
    loadedCommunityPrefs: new Set(),
    myCommunityAtts: [],

    // User Feedback & Admin Dashboard state
    feedbackCategory: "suggestion",
    feedbackRating: 5,
    adminData: null,
    adminLoading: false,
    adminError: "",
    adminTab: "feedback", // 'feedback' | 'submissions' | 'users'
    adminStatusFilter: "all", // 'all' | 'open' | 'reviewed' | 'resolved'
    adminSubStatusFilter: "pending", // 'pending' | 'approved' | 'rejected' | 'all'
  };

  // Projection parameters (computed per viewport size)
  let stageWidth = 1280;
  let stageHeight = 800;
  let dpr = 1;
  let projParams = { minLon: 128, maxMy: 0.9, scale: 1, ox: 0, oy: 0 };

  let canvas, ctx;
  let canvasRect = { left: 0, top: 0, width: 1280, height: 800 };
  let bgGradAtt = null;
  let bgGradRail = null;
  let renderQueued = false;
  let tooltipRaf = 0;
  let pendingTooltipEvt = null;
  let hoverRaf = 0;
  let pendingHoverEvt = null;
  let lastHoverCheckTs = 0;

  function markInteracting() {
    if (!state.interacting) {
      state.interacting = true;
    }
    if (state.interactTimer) clearTimeout(state.interactTimer);
    state.interactTimer = setTimeout(() => {
      state.interacting = false;
      state.interactTimer = 0;
      if (state.appMode === "railway" && state.railOnlyInView && !state.railRouteMode && state.selectedRailLineId == null && state.selectedRailStationIdx == null && !el.drawer.classList.contains("closed")) {
        renderRailwayDrawer();
      }
      scheduleRender();
    }, 95);
  }

  // DOM Elements
  const el = {
    app: document.getElementById("app"),
    stage: document.getElementById("map-stage"),
    canvas: document.getElementById("japan-canvas"),
    loading: document.getElementById("loading-overlay"),
    tooltip: document.getElementById("map-tooltip"),
    breadcrumb: document.getElementById("breadcrumb"),
    modeSwitcher: document.getElementById("mode-switcher"),
    regionBar: document.getElementById("region-bar"),
    railFilterBar: document.getElementById("rail-filter-bar"),
    groupModeBar: document.getElementById("group-mode-bar"),
    btnHome: document.getElementById("btn-home"),
    btnBackJapan: document.getElementById("btn-back-japan"),
    btnRailList: document.getElementById("btn-rail-list"),
    btnRailRoute: document.getElementById("btn-rail-route"),
    btnGroupList: document.getElementById("btn-group-list"),
    btnToggleIslands: document.getElementById("btn-toggle-islands"),
    btnLayerSpots: document.getElementById("btn-layer-spots"),
    btnLayerRails: document.getElementById("btn-layer-rails"),
    btnLayerAirports: document.getElementById("btn-layer-airports"),
    btnLassoDraw: document.getElementById("btn-lasso-draw"),
    pickGpsBanner: document.getElementById("pick-gps-banner"),
    btnPickGpsCancel: document.getElementById("btn-pick-gps-cancel"),
    lassoBanner: document.getElementById("lasso-banner"),
    lassoBannerText: document.getElementById("lasso-banner-text"),
    btnLassoRedraw: document.getElementById("btn-lasso-redraw"),
    btnLassoClear: document.getElementById("btn-lasso-clear"),
    btnZoomIn: document.getElementById("btn-zoom-in"),
    btnZoomOut: document.getElementById("btn-zoom-out"),
    btnZoomReset: document.getElementById("btn-zoom-reset"),
    mapHint: document.getElementById("map-hint"),
    mapHintText: document.getElementById("map-hint-text"),
    batchGroupBar: document.getElementById("batch-group-bar"),
    batchBarText: document.getElementById("batch-bar-text"),
    btnBatchAddGroup: document.getElementById("btn-batch-add-group"),
    btnBatchClear: document.getElementById("btn-batch-clear"),
    shareToast: document.getElementById("share-toast"),
    tripImportInput: document.getElementById("trip-import-input"),

    searchWrap: document.getElementById("search-wrap"),
    btnMobileSearch: document.getElementById("btn-mobile-search"),
    searchInput: document.getElementById("search-input"),
    searchClear: document.getElementById("search-clear"),
    searchDropdown: document.getElementById("search-dropdown"),

    btnFavorites: document.getElementById("btn-favorites"),
    favCount: document.getElementById("fav-count"),
    btnGroups: document.getElementById("btn-groups"),
    groupsCount: document.getElementById("groups-count"),
    settingsWrap: document.getElementById("settings-wrap"),
    btnSettings: document.getElementById("btn-settings"),
    typoPopover: document.getElementById("typo-popover"),

    // Auth & Groups UI elements
    authWrap: document.getElementById("auth-wrap"),
    btnAuthSignIn: document.getElementById("btn-auth-signin"),
    btnAuthProfile: document.getElementById("btn-auth-profile"),
    authAvatar: document.getElementById("auth-avatar"),
    authProfileName: document.getElementById("auth-profile-name"),
    authDropdown: document.getElementById("auth-dropdown"),
    authDdAvatar: document.getElementById("auth-dd-avatar"),
    authDdName: document.getElementById("auth-dd-name"),
    authDdEmail: document.getElementById("auth-dd-email"),
    authDdSync: document.getElementById("auth-dd-sync"),
    btnAuthOpenGroups: document.getElementById("btn-auth-open-groups"),
    btnAuthFeedback: document.getElementById("btn-auth-feedback"),
    btnAuthAdmin: document.getElementById("btn-auth-admin"),
    btnAuthSignOut: document.getElementById("btn-auth-signout"),
    btnSettingsFeedback: document.getElementById("btn-settings-feedback"),

    feedbackBackdrop: document.getElementById("feedback-modal-backdrop"),
    btnFeedbackClose: document.getElementById("btn-feedback-close"),
    btnFeedbackCancel: document.getElementById("btn-feedback-cancel"),
    feedbackForm: document.getElementById("feedback-form"),
    fbSuccessBox: document.getElementById("fb-success-box"),
    fbErrorBox: document.getElementById("fb-error-box"),
    fbMessage: document.getElementById("fb-message"),
    fbCharCount: document.getElementById("fb-char-count"),
    btnFeedbackSubmit: document.getElementById("btn-feedback-submit"),

    adminBackdrop: document.getElementById("admin-backdrop"),
    btnAdminClose: document.getElementById("btn-admin-close"),
    btnAdminRefresh: document.getElementById("btn-admin-refresh"),
    adminBody: document.getElementById("admin-body"),

    authModalBackdrop: document.getElementById("auth-modal-backdrop"),
    btnAuthModalClose: document.getElementById("btn-auth-modal-close"),
    authWebviewWarning: document.getElementById("auth-webview-warning"),
    authErrorMsg: document.getElementById("auth-error-msg"),
    btnGoogleContinue: document.getElementById("btn-google-continue"),
    btnGoogleContinueText: document.getElementById("btn-google-continue-text"),

    groupFilterBanner: document.getElementById("group-filter-banner"),
    gfbDot: document.getElementById("gfb-dot"),
    gfbText: document.getElementById("gfb-text"),
    btnClearGroupFilter: document.getElementById("btn-clear-group-filter"),

    groupFormBackdrop: document.getElementById("group-form-backdrop"),
    groupFormTitle: document.getElementById("group-form-title"),
    btnGroupFormClose: document.getElementById("btn-group-form-close"),
    btnGroupFormCancel: document.getElementById("btn-group-form-cancel"),
    groupForm: document.getElementById("group-form"),
    gfName: document.getElementById("gf-name"),
    gfNote: document.getElementById("gf-note"),
    gfColorRow: document.getElementById("gf-color-row"),

    groupPickerBackdrop: document.getElementById("group-picker-backdrop"),
    btnGroupPickerClose: document.getElementById("btn-group-picker-close"),
    gpAttractionName: document.getElementById("gp-attraction-name"),
    gpList: document.getElementById("gp-list"),
    gpQuickCreate: document.getElementById("gp-quick-create"),
    gpQuickInput: document.getElementById("gp-quick-input"),
    btnDetailGroup: document.getElementById("btn-detail-group"),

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
    cfGpsPaste: document.getElementById("cf-gps-paste"),
    cfLat: document.getElementById("cf-lat"),
    cfLon: document.getElementById("cf-lon"),
    cfGpsStatus: document.getElementById("cf-gps-status"),
    btnCfPickMap: document.getElementById("btn-cf-pick-map"),
    btnCfGeoSearch: document.getElementById("btn-cf-geo-search"),
    btnCfGpsClear: document.getElementById("btn-cf-gps-clear"),
    btnCfPickPhotos: document.getElementById("btn-cf-pick-photos"),
    cfPhotoPreview: document.getElementById("cf-photo-preview"),
  };

  /* -------------------- i18n Helpers -------------------- */
  function i18n() {
    return window.I18N || null;
  }
  function t(key, params) {
    const mod = i18n();
    return mod ? mod.t(key, params) : key;
  }
  function prefName(p) {
    const mod = i18n();
    return mod ? mod.prefName(p) : (p ? p.nameZh : "");
  }
  function prefShortName(p) {
    const mod = i18n();
    return mod ? mod.prefShortName(p) : (p ? p.nameZh.replace(/[縣府都]$/, "") : "");
  }
  function prefRegion(p) {
    const mod = i18n();
    return mod ? mod.prefRegion(p) : (p ? p.region : "");
  }
  function prefCapital(p) {
    const mod = i18n();
    return mod ? mod.prefCapital(p) : (p ? p.capital : "");
  }
  function prefTagline(p) {
    const mod = i18n();
    return mod ? mod.prefTagline(p) : (p ? p.tagline : "");
  }
  function attrName(a) {
    const mod = i18n();
    return mod ? mod.attrName(a) : (a ? a.name : "");
  }
  function attrSubName(a) {
    const mod = i18n();
    return mod ? mod.attrSubName(a) : (a ? a.nameJa : "");
  }
  function attrMuni(a) {
    const mod = i18n();
    return mod ? mod.attrMuni(a) : (a ? a.municipalityName : "");
  }
  function attrCategory(cat) {
    const mod = i18n();
    return mod ? mod.attrCategory(cat) : (cat || "");
  }
  function attrTagline(a) {
    const mod = i18n();
    return mod ? mod.attrTagline(a) : (a ? a.tagline : "");
  }
  function attrDesc(a) {
    const mod = i18n();
    return mod ? mod.attrDesc(a) : (a ? a.description : "");
  }
  function attrHighlights(a) {
    const mod = i18n();
    return mod ? mod.attrHighlights(a) : (a && Array.isArray(a.highlights) ? a.highlights : []);
  }
  function attrAccess(a) {
    const mod = i18n();
    return mod ? mod.attrAccess(a) : (a ? a.access : "");
  }
  function attrBestSeason(a) {
    const mod = i18n();
    return mod ? mod.attrBestSeason(a) : (a ? a.bestSeason : "");
  }
  function attrHours(a) {
    const mod = i18n();
    return mod ? mod.attrHours(a) : (a ? a.hours : "");
  }

  function syncLangControlsUI() {
    const mod = i18n();
    const lang = mod ? mod.getLang() : "zh-TW";
    document.querySelectorAll(".lang-opt").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.langOpt === lang);
    });
  }

  async function switchLanguage(lang) {
    const mod = i18n();
    if (!mod) return;
    await mod.setLang(lang); // the onChange listener registered in init() refreshes the UI
  }

  function refreshAllDynamicUI() {
    if (el.searchInput) {
      el.searchInput.placeholder = state.appMode === "railway"
        ? t("rail.searchPlaceholder")
        : t("search.placeholder");
    }
    updateBreadcrumb();
    updateGroupFilterBanner();
    if (state.selectedAirportIata && !el.drawer.classList.contains("closed")) {
      const a = state.airportByIata.get(state.selectedAirportIata);
      if (a) renderAirportDetailInDrawer(a);
    } else if (state.mode === "lasso" && state.lassoResults) {
      computeLassoResults(); // spot labels are stored per language
      updateLassoBannerText();
      renderLassoDrawer();
    } else if (state.appMode === "railway" && state.mode !== "favorites" && state.mode !== "groups") {
      if (!el.drawer.classList.contains("closed")) {
        renderRailwayDrawer();
      }
      updateRailHintText();
    } else if (state.mode === "prefecture" && state.selectedPrefCode) {
      rebuildActivePins(state.selectedPrefCode);
      if (state.selectedRegionStationIdx != null) {
        renderStationDetailInDrawer(state.selectedRegionStationIdx, { mode: "region" });
      } else {
        renderPrefectureDrawer();
      }
      if (el.btnToggleIslands) {
        const sp = el.btnToggleIslands.querySelector("span");
        if (sp) sp.textContent = state.includeIslands ? t("map.mainlandOnly") : t("map.includeIslands");
      }
      updateAttractionHintText();
    } else if (state.appMode === "groups") {
      renderGroupModeBar();
      if (!el.drawer.classList.contains("closed")) renderGroupsDrawer();
      el.mapHintText.textContent = state.sharedTrip
        ? t("share.sharedModeBarTag", { name: state.sharedTrip.name })
        : (state.user ? t("groups.modeHint") : t("groups.modeHintSignIn"));
    } else if (state.mode === "favorites") {
      renderFavoritesDrawer();
    } else if (state.mode === "groups") {
      renderGroupsDrawer();
    } else {
      if (state.selectedPrefCodes.size > 0) {
        rebuildActivePins(Array.from(state.selectedPrefCodes));
        if (!el.drawer.classList.contains("closed")) renderMultiPrefDrawer();
      }
      updateAttractionHintText();
    }

    if (state.activeDetailId && !el.detailBackdrop.classList.contains("hidden")) {
      openAttractionDetail(state.activeDetailId);
    }
    if (state.pickerAttractionId && !el.groupPickerBackdrop.classList.contains("hidden")) {
      renderGroupPickerList();
    }
    updateBatchBar();
    const isPeek = el.drawer.classList.contains("peek");
    const isExp = el.drawer.classList.contains("expanded");
    if (!el.drawer.classList.contains("closed")) {
      setMobileSheetState(isPeek ? "peek" : isExp ? "expanded" : "half");
    }
    scheduleRender();
  }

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

  function unproject(x, y) {
    const lon = projParams.minLon + (x - projParams.ox) / (DEG * projParams.scale);
    const my = projParams.maxMy - (y - projParams.oy) / projParams.scale;
    const lat = (2 * Math.atan(Math.exp(my)) - Math.PI / 2) / DEG;
    return [
      Math.round(lon * 1e6) / 1e6,
      Math.round(lat * 1e6) / 1e6,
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
    } else if (state.selectedPrefCodes.size > 0) {
      rebuildActivePins(Array.from(state.selectedPrefCodes));
    }
    compileAllAirports();
  }

  /* -------------------- Commercial Passenger Airports Layer (83 Japan Airports) -------------------- */
  function airportName(a) {
    if (!a) return "";
    const lang = i18n() ? i18n().getLang() : "zh-TW";
    if (lang === "en") return a.nameEn || a.nameZh;
    if (lang === "ja") return a.nameJa || a.nameZh;
    return a.nameZh || a.nameJa;
  }

  function airportTierLabel(tier) {
    if (tier === "hub") return t("airport.tierHub");
    if (tier === "intl") return t("airport.tierIntl");
    return t("airport.tierDom");
  }

  function compileAllAirports() {
    const out = [];
    const byIata = new Map();
    for (let i = 0; i < state.rawAirports.length; i++) {
      const a = state.rawAirports[i];
      if (!a || typeof a.lon !== "number" || typeof a.lat !== "number") continue;
      const [x, y] = project(a.lon, a.lat);
      const item = { ...a, x, y };
      out.push(item);
      byIata.set(item.iata, item);
    }
    state.compiledAirports = out;
    state.airportByIata = byIata;
  }

  function isAirportVisible(a, k) {
    if (!state.showAirportsLayer) return false;
    if (state.selectedAirportIata === a.iata) return true;
    // In nationwide zoomed-out view, Okinawa sits inside the inset box
    if (a.prefCode === "47" && k < 2.2 && state.mode !== "prefecture") return false;
    if (state.appMode === "attractions" && state.mode === "prefecture" && state.selectedPrefCode) {
      if (a.prefCode === state.selectedPrefCode) return true;
      if (a.tier === "hub") return true;
      if (a.tier === "intl") return k >= 2.2;
      return k >= 3.8;
    }
    if (state.appMode === "attractions" && state.selectedPrefCodes.size > 0) {
      if (state.selectedPrefCodes.has(a.prefCode)) return true;
      if (a.tier === "hub") return true;
      if (a.tier === "intl") return k >= 2.2;
      return k >= 3.8;
    }
    if (a.tier === "hub") return true;
    if (a.tier === "intl") return k >= 1.9;
    return k >= 3.4;
  }

  function drawAirplaneGlyph(sx, sy, s) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.62); // crisp takeoff angle
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.05);
    ctx.lineTo(s * 0.22, -s * 0.3);
    ctx.lineTo(s * 1.05, s * 0.14);
    ctx.lineTo(s * 1.05, s * 0.36);
    ctx.lineTo(s * 0.22, s * 0.18);
    ctx.lineTo(s * 0.18, s * 0.72);
    ctx.lineTo(s * 0.52, s * 0.94);
    ctx.lineTo(s * 0.52, s * 1.08);
    ctx.lineTo(0, s * 0.94);
    ctx.lineTo(-s * 0.52, s * 1.08);
    ctx.lineTo(-s * 0.52, s * 0.94);
    ctx.lineTo(-s * 0.18, s * 0.72);
    ctx.lineTo(-s * 0.22, s * 0.18);
    ctx.lineTo(-s * 1.05, s * 0.36);
    ctx.lineTo(-s * 1.05, s * 0.14);
    ctx.lineTo(-s * 0.22, -s * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function clearRenderedLabelBoxes() {
    state.renderedLabelBoxes.length = 0;
  }

  function registerLabelHitBox(text, anchorX, anchorY, align, fontPx, hit) {
    if (!text || !hit || !ctx) return;
    const fKey = `${ctx.font}|${text}`;
    let w = state.labelWidthCache.get(fKey);
    if (w === undefined) {
      w = ctx.measureText(text).width;
      if (state.labelWidthCache.size > 1200) state.labelWidthCache.clear();
      state.labelWidthCache.set(fKey, w);
    }
    const padX = isMobileViewport() ? 6 : 4;
    const padY = isMobileViewport() ? 5 : 3;
    const halfH = fontPx * 0.58 + padY;
    const x0 = align === "center" ? anchorX - w / 2 - padX : anchorX - padX;
    const x1 = align === "center" ? anchorX + w / 2 + padX : anchorX + w + padX;
    state.renderedLabelBoxes.push({
      x0,
      y0: anchorY - halfH,
      x1,
      y1: anchorY + halfH,
      hit,
    });
  }

  function hitTestRenderedLabels(sx, sy, allowedTypes = null) {
    const boxes = state.renderedLabelBoxes;
    for (let i = boxes.length - 1; i >= 0; i--) {
      const b = boxes[i];
      if (sx >= b.x0 && sx <= b.x1 && sy >= b.y0 && sy <= b.y1) {
        if (!allowedTypes || allowedTypes.has(b.hit.type)) {
          return b.hit;
        }
      }
    }
    return null;
  }

  function drawAnimatedLabel(text, anchorX, anchorY, align, fontStr, fontPx, fillColor, strokeColor, lineWidth, hovT, hitObj) {
    ctx.font = fontStr;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = strokeColor;
    ctx.fillStyle = fillColor;
    const scaleBoost = hovT > 0.01 ? (1 + 0.18 * hovT) : 1;
    if (scaleBoost > 1) {
      ctx.save();
      ctx.translate(anchorX, anchorY);
      ctx.scale(scaleBoost, scaleBoost);
      ctx.strokeText(text, 0, 0);
      ctx.fillText(text, 0, 0);
      ctx.restore();
    } else {
      ctx.strokeText(text, anchorX, anchorY);
      ctx.fillText(text, anchorX, anchorY);
    }
    if (hitObj) {
      registerLabelHitBox(text, anchorX, anchorY, align, fontPx * scaleBoost, hitObj);
    }
  }

  function drawAirportsLayer(k, tx, ty, fast = false) {
    if (!state.showAirportsLayer || !state.compiledAirports.length) return;
    const mapFont = CANVAS_FONT_MAP[getActiveFontTheme()];
    const fScale = getActiveFontScale();
    const lblPx = Math.round(10.2 * fScale * 10) / 10;
    const occupied = new Set();

    // Draw in reverse order (dom -> intl -> hub) so major hubs always sit cleanly on top
    for (let i = state.compiledAirports.length - 1; i >= 0; i--) {
      const a = state.compiledAirports[i];
      if (!isAirportVisible(a, k)) continue;
      const sx = a.x * k + tx;
      const sy = a.y * k + ty;
      if (sx < -28 || sx > stageWidth + 28 || sy < 40 || sy > stageHeight + 28) continue;

      const isHub = a.tier === "hub";
      const isSel = state.selectedAirportIata === a.iata;
      const hovT = getStationHoverT("airport", a.iata);
      const isHov = hovT > 0.02;

      if (isSel || isHov || isHub) {
        ctx.beginPath();
        const haloR = isSel ? (13.5 + 2.5 * hovT) : (isHub ? (10.5 + 4.8 * hovT) : (7.5 + 5.5 * hovT));
        ctx.arc(sx, sy, haloR, 0, Math.PI * 2);
        ctx.fillStyle = isSel
          ? "rgba(200, 75, 49, 0.24)"
          : `rgba(2, 132, 199, ${(isHov ? (0.18 + 0.14 * hovT) : 0.16).toFixed(3)})`;
        ctx.fill();
      }

      const baseR = isHub ? 8.2 : (a.tier === "intl" ? 6.8 : 5.8);
      const drawR = isSel ? (9.4 + 1.4 * hovT) : (baseR + 2.6 * hovT);
      ctx.beginPath();
      ctx.arc(sx, sy, drawR, 0, Math.PI * 2);
      ctx.fillStyle = isSel ? "#c84b31" : (isHub ? "#0284c7" : "#0369a1");
      ctx.fill();
      ctx.lineWidth = (isSel || isHov) ? 2.2 : 1.7;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      drawAirplaneGlyph(sx, sy, drawR * 0.56);

      if (isSel || isHov || !fast) {
        const showFullName = isSel || isHov || k >= 4.2 || (state.mode === "prefecture" && a.prefCode === state.selectedPrefCode && k >= 2.6);
        const text = showFullName ? `${a.iata} ${airportName(a)}` : a.iata;
        const gx = Math.floor(sx / (showFullName ? 84 : 44));
        const gy = Math.floor((sy + 14) / 18);
        const oKey = `${gx},${gy}`;
        if (isSel || isHov || !occupied.has(oKey)) {
          occupied.add(oKey);
          drawAnimatedLabel(
            text,
            sx,
            sy + drawR + 8.5,
            "center",
            `700 ${lblPx}px ${mapFont}`,
            lblPx,
            isSel ? "#c84b31" : (hovT > 0.35 ? "#0284c7" : "#035388"),
            "rgba(255, 255, 255, 0.96)",
            3.2,
            hovT,
            { type: "airport", code: a.iata, airport: a }
          );
        }
      }
    }
  }

  function hitTestAirports(sx, sy) {
    if (!state.showAirportsLayer || !state.compiledAirports.length) return null;
    const { k, tx, ty } = state.cam;
    const hitR = isMobileViewport() ? 17 : 13;
    const hitRSq = hitR * hitR;
    // Hubs are first in compiledAirports so check front-to-back to give hubs priority
    for (let i = 0; i < state.compiledAirports.length; i++) {
      const a = state.compiledAirports[i];
      if (!isAirportVisible(a, k)) continue;
      const dx = sx - (a.x * k + tx);
      const dy = sy - (a.y * k + ty);
      if (dx * dx + dy * dy <= hitRSq) {
        return { type: "airport", code: a.iata, airport: a };
      }
    }
    return null;
  }

  const AIRPORT_WIKI_STORAGE_KEY = "japanmap_airport_wiki_v1";

  function loadAirportWikiFromStorage(cacheKey) {
    if (state.airportWikiCache.has(cacheKey)) return state.airportWikiCache.get(cacheKey);
    try {
      const raw = localStorage.getItem(AIRPORT_WIKI_STORAGE_KEY);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (obj && obj[cacheKey]) {
        state.airportWikiCache.set(cacheKey, obj[cacheKey]);
        return obj[cacheKey];
      }
    } catch (_) {}
    return null;
  }

  function saveAirportWikiToStorage(cacheKey, entry) {
    state.airportWikiCache.set(cacheKey, entry);
    try {
      let store = {};
      const raw = localStorage.getItem(AIRPORT_WIKI_STORAGE_KEY);
      if (raw) store = JSON.parse(raw) || {};
      store[cacheKey] = entry;
      const keys = Object.keys(store);
      if (keys.length > 90) keys.slice(0, keys.length - 90).forEach((k) => delete store[k]);
      localStorage.setItem(AIRPORT_WIKI_STORAGE_KEY, JSON.stringify(store));
    } catch (_) {}
  }

  async function fetchAirportWikiInfo(a, lang) {
    const cacheKey = `${a.iata}::${lang}`;
    const cached = loadAirportWikiFromStorage(cacheKey);
    if (cached) return cached;

    const wantLang = lang === "en" ? "en" : (lang === "ja" ? "ja" : "zh");
    const fetchJson = async (url) => {
      const resp = await fetch(url, { headers: { Accept: "application/json" } });
      if (!resp.ok) return null;
      return resp.json();
    };

    try {
      const titleParams = new URLSearchParams({
        action: "query",
        format: "json",
        origin: "*",
        redirects: "1",
        titles: a.wikiJa || a.nameJa,
        prop: "pageimages|extracts|langlinks|info",
        piprop: "thumbnail|original",
        pithumbsize: "800",
        exintro: "1",
        explaintext: "1",
        exsentences: "3",
        inprop: "url",
      });
      if (wantLang !== "ja") titleParams.set("lllang", wantLang);
      const data = await fetchJson(`https://ja.wikipedia.org/w/api.php?${titleParams.toString()}`);
      const pages = data && data.query && data.query.pages ? Object.values(data.query.pages) : [];
      const jaPage = pages.find((p) => !p.missing);
      if (!jaPage) {
        const emptyRes = { found: false };
        saveAirportWikiToStorage(cacheKey, emptyRes);
        return emptyRes;
      }

      let thumb = (jaPage.thumbnail && jaPage.thumbnail.source) || "";
      let origImg = (jaPage.original && jaPage.original.source) || thumb;
      let extract = (jaPage.extract || "").trim();
      let wikiUrl = jaPage.fullurl || `https://ja.wikipedia.org/wiki/${encodeURIComponent(jaPage.title || "")}`;
      let sourceLang = "ja";

      const ll = Array.isArray(jaPage.langlinks) && jaPage.langlinks.length ? jaPage.langlinks[0] : null;
      const targetTitle = ll && (ll["*"] || ll.title);
      if (wantLang !== "ja" && targetTitle) {
        const locParams = new URLSearchParams({
          action: "query",
          format: "json",
          origin: "*",
          titles: targetTitle,
          prop: "extracts|pageimages|info",
          exintro: "1",
          explaintext: "1",
          exsentences: "3",
          piprop: "thumbnail|original",
          pithumbsize: "800",
          inprop: "url",
        });
        if (wantLang === "zh") locParams.set("variant", "zh-tw");
        const locData = await fetchJson(`https://${wantLang}.wikipedia.org/w/api.php?${locParams.toString()}`);
        const lPages = locData && locData.query && locData.query.pages ? Object.values(locData.query.pages) : [];
        const lp = lPages.find((p) => !p.missing);
        if (lp) {
          if (lp.extract && lp.extract.trim()) {
            extract = lp.extract.trim();
            sourceLang = wantLang;
          }
          if (lp.fullurl) wikiUrl = lp.fullurl;
          if (!thumb && lp.thumbnail && lp.thumbnail.source) thumb = lp.thumbnail.source;
          if (!origImg && lp.original && lp.original.source) origImg = lp.original.source;
        }
      }

      const result = {
        found: Boolean(thumb || extract),
        title: jaPage.title || airportName(a),
        thumb,
        origImg: origImg || thumb,
        extract,
        wikiUrl,
        sourceLang,
      };
      saveAirportWikiToStorage(cacheKey, result);
      return result;
    } catch (_) {
      return { found: false };
    }
  }

  function findNearestStationsForAirport(a, maxKm = 8.0, limit = 6) {
    if (!state.railLoaded || !state.rawRailStations.length) return [];
    const hits = [];
    for (let i = 0; i < state.rawRailStations.length; i++) {
      const r = state.rawRailStations[i];
      if (Math.abs(r[2] - a.lat) > 0.1 || Math.abs(r[1] - a.lon) > 0.12) continue;
      const dKm = haversineKm(a.lon, a.lat, r[1], r[2]);
      if (dKm <= maxKm) {
        const sObj = state.railCompiledStations[i];
        if (sObj) hits.push({ dKm, stn: sObj });
      }
    }
    hits.sort((x, y) => x.dKm - y.dKm);
    return hits.slice(0, limit);
  }

  function selectAirport(iata, opts = { pan: true }) {
    const a = state.airportByIata.get(iata);
    if (!a) return;
    if (!state.showAirportsLayer) {
      state.showAirportsLayer = true;
      if (el.btnLayerAirports) el.btnLayerAirports.classList.add("active");
    }
    state.selectedAirportIata = a.iata;
    openDrawer();
    if (opts.pan) {
      const targetK = Math.max(state.cam.k, 10);
      const insets = getViewportInsets(true);
      const centerX = (stageWidth - insets.right) / 2;
      const centerY = insets.top + (stageHeight - insets.top - insets.bottom) / 2;
      animateCameraTo(targetK, centerX - targetK * a.x, centerY - targetK * a.y, 340);
    }
    renderAirportDetailInDrawer(a);
    scheduleRender();
  }

  function renderAirportDetailInDrawer(a) {
    if (!a) return;
    el.districtStrip.classList.add("hidden");
    el.drawerBody.scrollTop = 0;
    if (el.drawerScrollWrap) el.drawerScrollWrap.scrollTop = 0;

    const pref = state.prefByCode.get(a.prefCode);
    const pTitle = pref ? prefName(pref) : "";
    el.drawerKicker.textContent = `${t("airport.kicker")} · ${a.iata} / ${a.icao}`;
    el.drawerTitle.textContent = `✈️ ${airportName(a)}`;
    el.drawerSubtitle.textContent = `${pTitle ? `${pTitle} · ` : ""}${airportTierLabel(a.tier)}`;

    // Nearby attractions within 25 km
    const nearbyAtts = [];
    const all = allAttractions();
    for (let i = 0; i < all.length; i++) {
      const att = all[i];
      if (typeof att.lat !== "number" || typeof att.lon !== "number") continue;
      if (Math.abs(att.lat - a.lat) > 0.25 || Math.abs(att.lon - a.lon) > 0.3) continue;
      const dKm = haversineKm(a.lon, a.lat, att.lon, att.lat);
      if (dKm <= 25) nearbyAtts.push({ dKm, att });
    }
    nearbyAtts.sort((x, y) => x.dKm - y.dKm);
    const topAtts = nearbyAtts.slice(0, 8);

    const buildAccessHtml = () => {
      if (!state.railLoaded) {
        return `<div class="stn-wiki-loading"><span class="stn-wiki-spinner"></span><span>${escapeHtml(t("airport.accessLoading"))}</span></div>`;
      }
      const nearStns = findNearestStationsForAirport(a, 8.0, 6);
      if (!nearStns.length) {
        return `<p class="stn-wiki-empty" style="margin:6px 0 12px">${escapeHtml(t("airport.accessEmpty"))}</p>`;
      }
      return nearStns.map(({ dKm, stn }) => {
        const distTxt = dKm < 1 ? `${Math.round(dKm * 1000)} m` : `${dKm.toFixed(1)} km`;
        const lineNames = stn.lines.slice(0, 3).map((lid) => state.railCompiledById.get(lid)?.name).filter(Boolean).join(" · ");
        return `
          <button type="button" class="airport-stn-card" data-airport-stn="${stn.idx}">
            <div>
              <div class="airport-stn-name">🚉 ${escapeHtml(stn.name)}</div>
              ${lineNames ? `<div class="airport-stn-lines">${escapeHtml(lineNames)}${stn.lines.length > 3 ? ` +${stn.lines.length - 3}` : ""}</div>` : ""}
            </div>
            <span class="airport-stn-dist">${escapeHtml(distTxt)}</span>
          </button>
        `;
      }).join("");
    };

    const nearStnCount = state.railLoaded ? findNearestStationsForAirport(a, 8.0, 6).length : "…";

    el.drawerBody.innerHTML = `
      <div class="group-detail-bar">
        <button type="button" class="small-action-btn" id="btn-airport-focus">⌖ ${escapeHtml(t("airport.focusBtn"))}</button>
        <div class="group-detail-actions">
          ${pref ? `<button type="button" class="group-icon-btn" id="btn-airport-pref">🗾 ${escapeHtml(t("airport.explorePrefBtn"))}</button>` : ""}
          <button type="button" class="group-icon-btn" id="btn-airport-close">${escapeHtml(t("airport.backBtn"))}</button>
        </div>
      </div>
      <div class="airport-meta-row">
        <span class="airport-code-pill">IATA ${escapeHtml(a.iata)}</span>
        <span class="airport-code-pill">ICAO ${escapeHtml(a.icao)}</span>
        <span class="airport-tier-pill${a.tier === "hub" ? " hub" : ""}">${escapeHtml(airportTierLabel(a.tier))}</span>
      </div>
      <div class="stn-wiki-card" id="airport-wiki-card" data-airport-iata="${escapeHtml(a.iata)}">
        <div class="stn-wiki-loading">
          <span class="stn-wiki-spinner"></span>
          <span>${escapeHtml(t("airport.wikiLoading"))}</span>
        </div>
      </div>
      <div class="drawer-section-bar" style="margin-top:8px;">
        <h3 id="airport-access-heading">${escapeHtml(t("airport.accessHeading", { n: nearStnCount }))}</h3>
      </div>
      <div id="airport-access-list">${buildAccessHtml()}</div>
      ${topAtts.length ? `
        <div class="drawer-section-bar" style="margin-top:10px;">
          <h3>${escapeHtml(t("airport.nearbyHeading", { n: topAtts.length }))}</h3>
        </div>
        ${topAtts.map((entry) => {
          const distTxt = entry.dKm < 1 ? `${Math.round(entry.dKm * 1000)} m` : `${entry.dKm.toFixed(1)} km`;
          return `<div class="rail-near-card-wrap"><span class="rail-near-dist">✈️ ${escapeHtml(distTxt)}</span>${buildCardHtml(entry.att, true)}</div>`;
        }).join("")}
      ` : ""}
    `;

    const bindAccessStns = () => {
      el.drawerBody.querySelectorAll("[data-airport-stn]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const sIdx = Number(btn.dataset.airportStn);
          setAppMode("railway").then(() => selectRailStation(sIdx, { pan: true }));
        });
      });
    };

    document.getElementById("btn-airport-focus").addEventListener("click", () => {
      const targetK = Math.max(state.cam.k, 14);
      const insets = getViewportInsets(true);
      const centerX = (stageWidth - insets.right) / 2;
      const centerY = insets.top + (stageHeight - insets.top - insets.bottom) / 2;
      animateCameraTo(targetK, centerX - targetK * a.x, centerY - targetK * a.y, 340);
    });
    const prefBtn = document.getElementById("btn-airport-pref");
    if (prefBtn) {
      prefBtn.addEventListener("click", () => {
        state.selectedAirportIata = null;
        setAppMode("attractions").then(() => selectPrefecture(a.prefCode));
      });
    }
    document.getElementById("btn-airport-close").addEventListener("click", () => {
      state.selectedAirportIata = null;
      if (state.appMode === "railway") renderRailwayDrawer();
      else if (state.appMode === "groups") renderGroupsDrawer();
      else if (state.selectedPrefCode) renderPrefectureDrawer();
      else closeDrawer();
      scheduleRender();
    });
    bindAccessStns();
    if (topAtts.length) bindCardEvents(el.drawerBody);

    // Lazy-load rail network silently if not yet loaded, then populate nearest stations!
    if (!state.railLoaded) {
      ensureRailwayDataLoaded({ silent: true }).then(() => {
        if (state.selectedAirportIata !== a.iata) return;
        const listEl = document.getElementById("airport-access-list");
        const headEl = document.getElementById("airport-access-heading");
        if (listEl) {
          listEl.innerHTML = buildAccessHtml();
          bindAccessStns();
        }
        if (headEl) {
          headEl.textContent = t("airport.accessHeading", { n: findNearestStationsForAirport(a, 8.0, 6).length });
        }
      });
    }

    // Async fetch Wikipedia airport photo & localized summary
    const curLang = i18n() ? i18n().getLang() : "zh-TW";
    fetchAirportWikiInfo(a, curLang).then((info) => {
      const card = document.getElementById("airport-wiki-card");
      if (!card || card.dataset.airportIata !== a.iata) return;
      card.innerHTML = renderStationWikiCardHtml(info, airportName(a), a.lat, a.lon);
      const heroBtn = document.getElementById("btn-stn-wiki-hero");
      if (heroBtn && info && (info.origImg || info.thumb)) {
        heroBtn.addEventListener("click", () => {
          openLightbox([info.origImg || info.thumb], `${airportName(a)} (${a.iata})`, 0);
        });
      }
    });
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
      rawFc = await fetch(`./data/muni/${prefCode}.geojson`).then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      });
      state.rawMuniGeoByPref.set(prefCode, rawFc);
    }
    return compileMunicipalitiesForPref(prefCode, rawFc);
  }

  function shortenAttractionLabel(name) {
    const s = String(name || "").trim();
    const primary = s.split(/[・／/（(與及＆&]/)[0].trim() || s;
    return primary.length > 14 ? primary.slice(0, 13) + "…" : primary;
  }

  function rebuildActivePins(prefCodeOrList) {
    const codes = Array.isArray(prefCodeOrList)
      ? prefCodeOrList
      : (prefCodeOrList ? [prefCodeOrList] : []);
    const pins = [];
    for (let ci = 0; ci < codes.length; ci++) {
      const pCode = codes[ci];
      const atts = getAttractionsByPref(pCode);
      for (let i = 0; i < atts.length; i++) {
        const a = atts[i];
        let cx, cy, exactGps = false;
        if (typeof a.lon === "number" && typeof a.lat === "number") {
          const pt = project(a.lon, a.lat);
          cx = pt[0];
          cy = pt[1];
          exactGps = true;
        } else {
          const m = state.muniItemByCode.get(a.municipalityCode);
          if (!m) continue;
          cx = m.centroid[0];
          cy = m.centroid[1];
        }
        const fullName = attrName(a);
        pins.push({
          id: a.id,
          att: a,
          muniCode: a.municipalityCode,
          name: fullName,
          shortLabel: shortenAttractionLabel(fullName),
          category: attrCategory(a.category),
          muniName: attrMuni(a),
          cx,
          cy,
          exactGps,
        });
      }
      if (state.muniItemsByPref.has(pCode)) {
        rebuildMuniBatch(pCode);
      }
    }
    state.activePins = pins;
    state.activePinsVer++;
    state.pinClusterCache = null;
  }

  /* -------------------- Helpers (O(1) Indexed Caches) -------------------- */
  function invalidateAttractionCache() {
    state.attCacheAll = null;
    state.attCacheById = null;
    state.attCacheByPref = null;
    state.attCacheByMuni = null;
    state.attCacheVer++;
    state.railSpotsCache = null;
    state.groupMapItemsCache = null;
  }

  function ensureAttractionCache() {
    if (state.attCacheAll) return;
    const seen = new Set();
    const all = [];
    const pushUnique = (list) => {
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        if (!a || !a.id || seen.has(a.id)) continue;
        seen.add(a.id);
        all.push(a);
      }
    };
    pushUnique(state.baseAttractions);
    pushUnique(state.customAttractions);
    for (const list of state.communityByPref.values()) {
      pushUnique(list);
    }
    pushUnique(state.myCommunityAtts);
    if (state.sharedTrip && Array.isArray(state.sharedTrip.customSpots)) {
      pushUnique(state.sharedTrip.customSpots);
    }

    const byId = new Map();
    const byPref = new Map();
    const byMuni = new Map();
    for (let i = 0; i < all.length; i++) {
      const a = all[i];
      byId.set(a.id, a);
      let pArr = byPref.get(a.prefCode);
      if (!pArr) { pArr = []; byPref.set(a.prefCode, pArr); }
      pArr.push(a);
      let mArr = byMuni.get(a.municipalityCode);
      if (!mArr) { mArr = []; byMuni.set(a.municipalityCode, mArr); }
      mArr.push(a);
    }
    state.attCacheAll = all;
    state.attCacheById = byId;
    state.attCacheByPref = byPref;
    state.attCacheByMuni = byMuni;
  }

  function getAttractionByIdMap() {
    ensureAttractionCache();
    return state.attCacheById;
  }

  async function ensurePrefectureCommunityLoaded(prefCode) {
    if (state.loadedCommunityPrefs.has(prefCode)) return;
    if (!window.FirebaseClient || !window.FirebaseClient.fetchApprovedCommunityByPref) return;
    state.loadedCommunityPrefs.add(prefCode);
    try {
      const list = await window.FirebaseClient.fetchApprovedCommunityByPref(prefCode);
      if (list.length) {
        state.communityByPref.set(prefCode, list);
        invalidateAttractionCache();
      }
    } catch (err) {
      state.loadedCommunityPrefs.delete(prefCode);
      console.warn("Failed to load community attractions for pref", prefCode, err);
    }
  }

  /* Loads community spots in the background, then adds them to whichever prefecture view is still open. */
  function loadCommunityInBackground(codes) {
    const pending = codes.filter((c) => !state.loadedCommunityPrefs.has(c));
    if (!pending.length) return;
    Promise.all(pending.map((c) => ensurePrefectureCommunityLoaded(c))).then(() => {
      const current = state.selectedPrefCode ? [state.selectedPrefCode] : Array.from(state.selectedPrefCodes);
      if (!pending.some((c) => current.includes(c) && (state.communityByPref.get(c) || []).length)) return;
      rebuildActivePins(current);
      refreshPrefectureCards();
      scheduleRender();
    });
  }

  async function loadMyCommunityAttractions() {
    if (!window.FirebaseClient || !window.FirebaseClient.getUser()) {
      state.myCommunityAtts = [];
      invalidateAttractionCache();
      return;
    }
    try {
      state.myCommunityAtts = await window.FirebaseClient.fetchMyCommunityAttractions();
      invalidateAttractionCache();
      if (state.mode === "prefecture" && state.selectedPrefCode) {
        rebuildActivePins(state.selectedPrefCode);
        refreshPrefectureCards();
        scheduleRender();
      }
    } catch (err) {
      console.warn("Failed to load user submissions:", err);
    }
  }

  function removeCommunityAttractionLocal(attId, prefCode) {
    state.myCommunityAtts = state.myCommunityAtts.filter((a) => a.id !== attId);
    if (prefCode && state.communityByPref.has(prefCode)) {
      state.communityByPref.set(
        prefCode,
        state.communityByPref.get(prefCode).filter((a) => a.id !== attId)
      );
    }
    invalidateAttractionCache();
  }

  function allAttractions() {
    ensureAttractionCache();
    return state.attCacheAll;
  }

  function getAttractionImages(att) {
    const base = Array.isArray(att.images) ? att.images : [];
    const extra = Array.isArray(state.extraPhotos[att.id]) ? state.extraPhotos[att.id] : [];
    return [...base, ...extra].map(normalizeAssetUrl);
  }

  function getAttractionsByPref(prefCode) {
    ensureAttractionCache();
    return state.attCacheByPref.get(prefCode) || [];
  }

  function getAttractionsByMuni(muniCode) {
    ensureAttractionCache();
    return state.attCacheByMuni.get(muniCode) || [];
  }

  function formatMuniName(props, code) {
    const mList = getAttractionsByMuni(code);
    if (mList.length) {
      const localized = attrMuni(mList[0]);
      if (localized) return localized;
    }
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
    if (window.FirebaseClient && window.FirebaseClient.getUser()) {
      window.FirebaseClient.syncUserProfileAndFavorites(Array.from(state.favorites)).catch(() => {});
    }
  }

  /* Updates the heart on visible cards in place, so the list keeps its scroll position. */
  function syncFavHearts() {
    el.drawerBody.querySelectorAll(".card-fav-btn").forEach((btn) => {
      const isFav = state.favorites.has(btn.dataset.favAid);
      btn.classList.toggle("active", isFav);
      btn.title = isFav ? t("drawer.favRemoveTitle") : t("drawer.favAddTitle");
    });
  }

  function toggleFavorite(aid) {
    if (state.favorites.has(aid)) state.favorites.delete(aid);
    else state.favorites.add(aid);
    syncFavorites();
    if (state.mode === "favorites") renderFavoritesDrawer();
    else syncFavHearts();
    if (state.activeDetailId === aid) updateDetailFavButton(aid);
  }

  async function pickLocalImages() {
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
  }

  /* -------------------- Canvas Setup & 60fps Renderer -------------------- */
  function setupCanvas() {
    const rect = el.stage.getBoundingClientRect();
    canvasRect = rect;
    stageWidth = Math.max(320, Math.round(rect.width || window.innerWidth));
    stageHeight = Math.max(300, Math.round(rect.height || window.innerHeight));
    const maxDpr = stageWidth <= 900 ? 1.5 : 1.75;
    dpr = Math.min(window.devicePixelRatio || 1, maxDpr);

    canvas = el.canvas;
    canvas.width = Math.round(stageWidth * dpr);
    canvas.height = Math.round(stageHeight * dpr);
    ctx = canvas.getContext("2d", { alpha: false });

    bgGradAtt = ctx.createRadialGradient(
      stageWidth * 0.38, stageHeight * 0.45, 40,
      stageWidth * 0.45, stageHeight * 0.5, Math.max(stageWidth, stageHeight) * 0.78
    );
    bgGradAtt.addColorStop(0, "#e7f0f5");
    bgGradAtt.addColorStop(0.7, "#d4e4ee");
    bgGradAtt.addColorStop(1, "#c4d8e7");

    bgGradRail = ctx.createRadialGradient(
      stageWidth * 0.4, stageHeight * 0.45, 40,
      stageWidth * 0.48, stageHeight * 0.5, Math.max(stageWidth, stageHeight) * 0.8
    );
    bgGradRail.addColorStop(0, "#ebf2f7");
    bgGradRail.addColorStop(0.7, "#dce8f0");
    bgGradRail.addColorStop(1, "#cedee9");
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
    if (state.appMode === "railway") {
      renderRailwayFrame();
      return;
    }
    if (state.appMode === "groups") {
      renderGroupModeFrame();
      return;
    }
    clearRenderedLabelBoxes();
    const { k, tx, ty } = state.cam;
    const fast = state.interacting || Boolean(state.animId);

    // 1. Sea background gradient (cached — zero per-frame allocation!)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = bgGradAtt || "#d4e4ee";
    ctx.fillRect(0, 0, stageWidth, stageHeight);

    // 2. Map-space transform
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * tx, dpr * ty);
    ctx.lineJoin = fast ? "bevel" : "round";

    // Subtle nautical grid (only when settled & zoomed out — prevents Skia high-zoom dash explosion!)
    if (!fast && k < 5.0 && state.graticulePath) {
      ctx.save();
      ctx.strokeStyle = "rgba(36, 71, 110, 0.08)";
      ctx.lineWidth = 0.8 / k;
      ctx.setLineDash([3 / k, 5 / k]);
      ctx.stroke(state.graticulePath);
      ctx.restore();
    }

    const isPrefMode = state.mode === "prefecture" && state.selectedPrefCode;
    const isMultiPrefMode = !isPrefMode && state.selectedPrefCodes.size > 0;
    const hasLasso = Boolean(state.lassoPath2d);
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

      const isSelected = (isPrefMode && item.code === state.selectedPrefCode)
        || (isMultiPrefMode && state.selectedPrefCodes.has(item.code));
      const isHovered = hover && hover.type === "pref" && hover.code === item.code;

      if (hasLasso && !isPrefMode && !isMultiPrefMode) {
        // Ultra-clean minimalist light ivory basemap whenever a custom Lasso region is active!
        ctx.fillStyle = isHovered ? "#efe9dc" : "#f5f2eb";
        ctx.fill(item.path2d);
        ctx.strokeStyle = "#d6d1c4";
        ctx.lineWidth = 0.85 / k;
        ctx.stroke(item.path2d);
      } else if (isPrefMode || isMultiPrefMode) {
        if (isSelected) {
          ctx.fillStyle = "#faf7f1";
          ctx.fill(item.path2d);
          ctx.strokeStyle = isMultiPrefMode ? "#c84b31" : "#24476e";
          ctx.lineWidth = (isMultiPrefMode ? 2.0 : 1.6) / k;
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
    if (!isPrefMode && !isMultiPrefMode && !hasLasso && hover && hover.type === "pref") {
      const hItem = state.prefItemByCode.get(hover.code);
      if (hItem) {
        ctx.strokeStyle = "#c84b31";
        ctx.lineWidth = 2.2 / k;
        ctx.stroke(hItem.path2d);
      }
    }

    // 4. Draw zoomed-in prefecture(s) sub-administrative districts in batched Path2D calls!
    if (isPrefMode || isMultiPrefMode) {
      const activePrefList = isPrefMode ? [state.selectedPrefCode] : Array.from(state.selectedPrefCodes);
      for (let pi = 0; pi < activePrefList.length; pi++) {
        const pCode = activePrefList[pi];
        const batches = state.muniBatchesByPref.get(pCode);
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
        if (isMultiPrefMode) {
          const pItem = state.prefItemByCode.get(pCode);
          if (pItem) {
            ctx.strokeStyle = "#c84b31";
            ctx.lineWidth = 2.0 / k;
            ctx.stroke(pItem.path2d);
          }
        }
      }

      if (isPrefMode) {
        const hoverCode = hover && hover.type === "muni"
          ? hover.code
          : hover && hover.type === "pin"
            ? hover.muniCode
            : null;
        if (hoverCode && !state.selectedMuniCodes.has(hoverCode)) {
          const hMuni = state.muniItemByCode.get(hoverCode);
          if (hMuni && hMuni.prefCode === state.selectedPrefCode) {
            ctx.fillStyle = "#f2c8b8";
            ctx.fill(hMuni.path2d);
            ctx.strokeStyle = "#c84b31";
            ctx.lineWidth = 1.8 / k;
            ctx.stroke(hMuni.path2d);
          }
        }

        const selMunis = getActiveSelectedMuniItems();
        for (let i = 0; i < selMunis.length; i++) {
          const aMuni = selMunis[i];
          ctx.fillStyle = "#e89c88";
          ctx.fill(aMuni.path2d);
          ctx.strokeStyle = "#c84b31";
          ctx.lineWidth = 2.4 / k;
          ctx.stroke(aMuni.path2d);
        }
      }

      // 4b. District-Scoped Railway Overlay in Regions Mode (pre-filtered per district — zero 607-line scan!)
      if (state.showRailsLayer && state.railLoaded) {
        const clipTarget = getDistrictClipTarget();
        if (clipTarget && clipTarget.lines.length) {
          const dLines = clipTarget.lines;
          const logK = Math.log2(Math.max(1, k));
          ctx.save();
          ctx.clip(clipTarget.path2d);
          ctx.lineJoin = "bevel";
          ctx.lineCap = "butt";
          for (let i = dLines.length - 1; i >= 0; i--) {
            const l = dLines[i];
            const lb = l.bbox;
            if (lb[2] < viewMinX || lb[0] > viewMaxX || lb[3] < viewMinY || lb[1] > viewMaxY) continue;
            const isShink = l.cat === "shinkansen";
            const px = isShink ? Math.min(4.2, 2.1 + logK * 0.55) : Math.min(2.6, 1.05 + logK * 0.36);
            ctx.globalAlpha = isShink ? 0.92 : 0.78;
            ctx.strokeStyle = l.col;
            ctx.lineWidth = px / k;
            ctx.stroke(l.path2d);
          }
          // Glow-highlight hovered railway track inside the district for instant cross-mode feedback!
          if (hover && hover.type === "regionRailLine") {
            const hl = state.railCompiledById.get(hover.id);
            if (hl) {
              ctx.globalAlpha = 1;
              ctx.strokeStyle = "rgba(255, 255, 255, 0.96)";
              ctx.lineWidth = 6.0 / k;
              ctx.stroke(hl.path2d);
              ctx.strokeStyle = hl.col;
              ctx.lineWidth = 3.4 / k;
              ctx.stroke(hl.path2d);
            }
          }
          ctx.restore();
          ctx.globalAlpha = 1;
        }
      }
    }

    // 5. Screen-space crisp labels, pins & Okinawa inset (always razor-sharp!)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (!isPrefMode) {
      // Prefecture labels (in multi-pref mode, keep subtle labels on unselected neighbors for easy Ctrl-clicking!)
      const fontSize = Math.min(13.5, Math.max(10, 11 * Math.pow(k, 0.25))) * getActiveFontScale();
      const mapFont = CANVAS_FONT_MAP[getActiveFontTheme()];
      ctx.font = `700 ${fontSize}px ${mapFont}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";

      for (let i = 0; i < state.prefItems.length; i++) {
        const item = state.prefItems[i];
        if (item.code === "47") continue;
        if (isMultiPrefMode && state.selectedPrefCodes.has(item.code) && k >= 2.2) continue;
        const sx = item.labelPos[0] * k + tx;
        const sy = item.labelPos[1] * k + ty;
        if (sx < -40 || sx > stageWidth + 40 || sy < 50 || sy > stageHeight + 30) continue;
        const dimmed = isMultiPrefMode
          ? !state.selectedPrefCodes.has(item.code)
          : (state.activeRegion !== "all" && item.meta.regionKey !== state.activeRegion);
        const labelTxt = prefShortName(item.meta);
        ctx.globalAlpha = hasLasso ? 0.36 : (isMultiPrefMode ? (dimmed ? 0.55 : 0.9) : (dimmed ? 0.22 : 0.92));
        ctx.lineWidth = hasLasso ? 2.5 : 3;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
        ctx.strokeText(labelTxt, sx, sy);
        ctx.fillStyle = (hasLasso || (isMultiPrefMode && dimmed)) ? "#4b6075" : "#1b2d42";
        ctx.fillText(labelTxt, sx, sy);
      }
      ctx.globalAlpha = 1;

      // Draw crisp GPS attraction pins across ALL multi-selected prefectures!
      if (isMultiPrefMode && state.showSpotsLayer) {
        drawActivePins(k, tx, ty, hover, fast);
      }

      // Okinawa cartographic inset box (hidden when zoomed into a custom Lasso or zoomed multi-pref region)
      if ((!hasLasso && !isMultiPrefMode) || k < 2.2) {
        drawOkinawaInset(hover && hover.type === "inset", hasLasso);
      }
    } else {
      // Draw district stations inside selected sub-district(s) as part of Spots layer!
      if (state.showSpotsLayer && state.railLoaded && state.selectedMuniCodes.size > 0 && k >= 6 && state.railStationGrid) {
        drawDistrictStationsInRegions(k, tx, ty, fast);
      }
      // Draw crisp GPS attraction pins (controlled by Spots layer toggle!)
      if (state.showSpotsLayer) {
        drawActivePins(k, tx, ty, hover, fast);
      }
    }

    // Commercial Passenger Airports Layer (83 Japan airports — crisp aviation badges!)
    if (state.showAirportsLayer) {
      drawAirportsLayer(k, tx, ty, fast);
    }

    // Freehand Lasso Region Overlay (clipped railways + inside spots & stations!)
    if (state.lassoDrawing || state.lassoPath2d) {
      drawLassoOverlay(k, tx, ty, hover);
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

  function drawOkinawaInset(isHovered, isRailMode = false) {
    const box = getInsetBox();
    const compact = box.w < 140;
    const dimmed = !isRailMode && state.activeRegion !== "all" && state.activeRegion !== "kyushu";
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
    ctx.fillText(
      compact ? t("map.okinawaInsetTitleCompact") : t("map.okinawaInsetTitle"),
      box.x + (compact ? 8 : 12),
      box.y + (compact ? 17 : 22)
    );

    ctx.font = `500 ${compact ? 9.5 : 10.5}px ${bodyFont}`;
    ctx.fillStyle = "#5b6d82";
    const subTxt = isRailMode
      ? (compact ? "ゆいレール" : t("rail.okinawaRailSub"))
      : (compact ? t("map.okinawaInsetSubCompact", { n: okiCnt }) : t("map.okinawaInsetSub", { n: okiCnt }));
    ctx.fillText(subTxt, box.x + (compact ? 8 : 12), box.y + (compact ? 29 : 37));

    if (state.okinawaInsetPath) {
      ctx.fillStyle = isRailMode ? "#f5f2eb" : (isHovered ? REGION_HOVER_COLORS.kyushu : REGION_COLORS.kyushu);
      ctx.fill(state.okinawaInsetPath);
      ctx.strokeStyle = isHovered ? "#c84b31" : (isRailMode ? "#c84b31" : "#ffffff");
      ctx.lineWidth = 0.9;
      ctx.stroke(state.okinawaInsetPath);
    }

    ctx.restore();
  }

  function getActiveSelectedMuniItems() {
    const out = [];
    if (!state.selectedPrefCode || !state.selectedMuniCodes.size) return out;
    for (const code of state.selectedMuniCodes) {
      const m = state.muniItemByCode.get(code);
      if (m && m.prefCode === state.selectedPrefCode) out.push(m);
    }
    return out;
  }

  function getDistrictClipTarget() {
    const prefCode = state.selectedPrefCode;
    const isMultiPref = !prefCode && state.selectedPrefCodes.size > 0;
    if (!prefCode && !isMultiPref) return null;

    const selMunis = prefCode ? getActiveSelectedMuniItems() : [];
    const prefKey = prefCode ? prefCode : `multi:${Array.from(state.selectedPrefCodes).sort().join(",")}`;
    const muniKey = selMunis.length ? selMunis.map((m) => m.muniCode).sort().join(",") : "";
    const key = `${prefKey}|${muniKey}|${state.railLoaded ? 1 : 0}`;
    if (state.districtClipCache && state.districtClipCache.key === key) {
      return state.districtClipCache.target;
    }

    let path2d = null;
    let bbox = null;
    if (isMultiPref) {
      const pItems = Array.from(state.selectedPrefCodes)
        .map((c) => state.prefItemByCode.get(c))
        .filter(Boolean);
      if (!pItems.length) return null;
      if (pItems.length === 1) {
        path2d = pItems[0].path2d;
        bbox = pItems[0].bbox;
      } else {
        const combinedPath = new Path2D();
        for (let i = 0; i < pItems.length; i++) combinedPath.addPath(pItems[i].path2d);
        path2d = combinedPath;
        bbox = unionBboxes(pItems.map((p) => p.bbox));
      }
    } else if (!selMunis.length) {
      const pItem = state.prefItemByCode.get(prefCode);
      if (!pItem) return null;
      path2d = pItem.path2d;
      bbox = pItem.bbox;
    } else if (selMunis.length === 1) {
      path2d = selMunis[0].path2d;
      bbox = selMunis[0].bbox;
    } else {
      const combinedPath = new Path2D();
      for (let i = 0; i < selMunis.length; i++) {
        combinedPath.addPath(selMunis[i].path2d);
      }
      path2d = combinedPath;
      bbox = unionBboxes(selMunis.map((m) => m.bbox));
    }

    // Pre-filter railway lines intersecting district bbox ONCE (zero per-frame 607-line scans!)
    const lines = [];
    if (state.railLoaded && state.railCompiledLines.length) {
      for (let i = 0; i < state.railCompiledLines.length; i++) {
        const l = state.railCompiledLines[i];
        const lb = l.bbox;
        if (lb[2] < bbox[0] || lb[0] > bbox[2] || lb[3] < bbox[1] || lb[1] > bbox[3]) continue;
        lines.push(l);
      }
    }

    // Pre-compute stations strictly inside selected sub-district(s) ONCE (zero per-frame isPointInPath!)
    const stations = [];
    if (selMunis.length && state.railLoaded && state.railStationGrid && ctx) {
      const gx0 = Math.floor(bbox[0] / RAIL_STN_CELL);
      const gx1 = Math.floor(bbox[2] / RAIL_STN_CELL);
      const gy0 = Math.floor(bbox[1] / RAIL_STN_CELL);
      const gy1 = Math.floor(bbox[3] / RAIL_STN_CELL);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      for (let gx = gx0; gx <= gx1; gx++) {
        for (let gy = gy0; gy <= gy1; gy++) {
          const bucket = state.railStationGrid.get(`${gx},${gy}`);
          if (!bucket) continue;
          for (let i = 0; i < bucket.length; i++) {
            const s = bucket[i];
            if (s.x < bbox[0] || s.x > bbox[2] || s.y < bbox[1] || s.y > bbox[3]) continue;
            if (ctx.isPointInPath(path2d, s.x, s.y)) {
              stations.push(s);
            }
          }
        }
      }
      ctx.restore();
    }

    const target = { path2d, bbox, lines, stations };
    state.districtClipCache = { key, target };
    return target;
  }

  function getActiveSelectedRailLines() {
    const out = [];
    for (const id of state.selectedRailLineIds) {
      const l = state.railCompiledById.get(id);
      if (l) out.push(l);
    }
    return out;
  }

  function drawDistrictStationsInRegions(k, tx, ty, fast = false) {
    const clipTarget = getDistrictClipTarget();
    if (!clipTarget || !clipTarget.stations.length) return;
    const stns = clipTarget.stations;

    const mapFont = CANVAS_FONT_MAP[getActiveFontTheme()];
    const fScale = getActiveFontScale();
    const px = Math.round(9.8 * fScale * 10) / 10;
    const occupied = new Set();
    let count = 0;
    const maxLabels = k >= 35 ? 40 : 18;

    for (let i = 0; i < stns.length; i++) {
      const s = stns[i];
      const sx = s.x * k + tx;
      const sy = s.y * k + ty;
      if (sx < -20 || sx > stageWidth + 20 || sy < 40 || sy > stageHeight + 20) continue;
      const isHub = s.lines.length >= 2;
      const isSelStn = state.selectedRegionStationIdx === s.idx;
      const isBatchStn = state.batchSelectedStations.has(s.key);
      const hovT = getStationHoverT("regionRailStation", s.idx);
      const isHovStn = hovT > 0.02;
      if (isSelStn || isBatchStn || isHovStn) {
        ctx.beginPath();
        ctx.arc(sx, sy, (isSelStn || isBatchStn) ? (11 + 2.5 * hovT) : (5.5 + 6.8 * hovT), 0, Math.PI * 2);
        ctx.fillStyle = isBatchStn
          ? "rgba(29, 122, 101, 0.25)"
          : isSelStn
            ? "rgba(200, 75, 49, 0.22)"
            : `rgba(0, 82, 165, ${(0.24 * hovT).toFixed(3)})`;
        ctx.fill();
      }
      const baseR = isHub ? 3.8 : 2.8;
      const drawR = (isSelStn || isBatchStn) ? (6.2 + 1.4 * hovT) : (baseR + 3.2 * hovT);
      ctx.beginPath();
      ctx.arc(sx, sy, drawR, 0, Math.PI * 2);
      ctx.fillStyle = isBatchStn ? "#1d7a65" : (isSelStn ? "#c84b31" : (hovT > 0.35 ? "#0052a5" : "#ffffff"));
      ctx.fill();
      ctx.lineWidth = (isSelStn || isBatchStn || hovT > 0.35) ? 2.2 : (isHub ? 1.8 : 1.4);
      ctx.strokeStyle = (isSelStn || isBatchStn || hovT > 0.35) ? "#ffffff" : "#0052a5";
      ctx.stroke();

      if (isSelStn || isBatchStn || isHovStn || (!fast && count < maxLabels && (isHub || k >= 11))) {
        const ox = Math.floor(sx / 68);
        const oy = Math.floor(sy / 18);
        const oKey = `${ox},${oy}`;
        if (isSelStn || isBatchStn || isHovStn || !occupied.has(oKey)) {
          occupied.add(oKey);
          count++;
          const lblX = sx + ((isSelStn || isBatchStn) ? 9 : (6 + 3.2 * hovT));
          drawAnimatedLabel(
            s.name,
            lblX,
            sy,
            "left",
            `${(isSelStn || isBatchStn || isHovStn) ? 700 : 600} ${px}px ${mapFont}`,
            px,
            isBatchStn ? "#1d7a65" : (isSelStn ? "#c84b31" : "#0052a5"),
            "rgba(255, 255, 255, 0.96)",
            2.8,
            hovT,
            { type: "regionRailStation", idx: s.idx, code: `rs-${s.idx}` }
          );
        }
      }
    }
  }

  function getGroupModeTargets() {
    if (state.sharedTrip) return [state.sharedTrip];
    if (!state.groups.length) return [];
    if (state.activeGroupMapFilterId) {
      const one = state.groups.find((g) => g.id === state.activeGroupMapFilterId);
      if (one) return [one];
    }
    return state.groups;
  }

  function getGroupMapItems(groupOrList) {
    const groups = Array.isArray(groupOrList) ? groupOrList : (groupOrList ? [groupOrList] : []);
    if (!groups.length) return { spots: [], stations: [] };
    const gIds = groups.map((g) => g.id).join(",");
    const curLang = i18n() ? i18n().getLang() : "zh-TW";
    const cacheKey = `${state.attCacheVer}|${state.groupsCacheVer}|${curLang}|${state.showSpotsLayer ? 1 : 0}|${gIds}`;
    if (state.groupMapItemsCache && state.groupMapItemsCache.key === cacheKey) {
      return state.groupMapItemsCache.data;
    }

    const spotMap = new Map();
    const stationMap = new Map();
    const attById = getAttractionByIdMap();

    for (let gi = 0; gi < groups.length; gi++) {
      const group = groups[gi];
      const gCol = group.color || "#c84b31";
      if (state.showSpotsLayer) {
        for (const aid of group.attractionIds || []) {
          if (spotMap.has(aid)) continue;
          const a = attById.get(aid);
          if (!a || typeof a.lon !== "number" || typeof a.lat !== "number") continue;
          const [x, y] = project(a.lon, a.lat);
          spotMap.set(aid, {
            id: a.id,
            att: a,
            x,
            y,
            color: gCol,
            groupName: group.name,
            label: shortenAttractionLabel(attrName(a)),
            fullName: attrName(a),
          });
        }
        for (const sk of group.stationIds || []) {
          if (stationMap.has(sk)) continue;
          const parsed = parseStationKey(sk);
          if (parsed.lon == null || parsed.lat == null) continue;
          const [x, y] = project(parsed.lon, parsed.lat);
          stationMap.set(sk, { key: sk, name: parsed.name, x, y, groupName: group.name });
        }
      }
    }
    const data = { spots: Array.from(spotMap.values()), stations: Array.from(stationMap.values()) };
    state.groupMapItemsCache = { key: cacheKey, data };
    return data;
  }

  function drawGroupMapPins(groups, k, tx, ty, hover) {
    const { spots, stations } = getGroupMapItems(groups);
    const mapFont = CANVAS_FONT_MAP[getActiveFontTheme()];
    const fScale = getActiveFontScale();
    const lblPx = Math.round(11 * fScale * 10) / 10;
    const occupied = new Set();

    const drawLabel = (text, sx, sy, color, force = false, hitObj = null, hovT = 0) => {
      const gx = Math.floor(sx / 76);
      const gy = Math.floor(sy / 18);
      const key = `${gx},${gy}`;
      if (!force && occupied.has(key)) return;
      occupied.add(key);
      drawAnimatedLabel(
        text,
        sx + 10 + 2.5 * hovT,
        sy,
        "left",
        `700 ${lblPx}px ${mapFont}`,
        lblPx,
        color,
        "rgba(255, 255, 255, 0.96)",
        3.2,
        hovT,
        hitObj
      );
    };

    // Draw saved stations (crisp indigo rounded badges — no redundant train emoji!)
    for (let i = 0; i < stations.length; i++) {
      const st = stations[i];
      const sx = st.x * k + tx;
      const sy = st.y * k + ty;
      if (sx < -24 || sx > stageWidth + 24 || sy < 40 || sy > stageHeight + 24) continue;
      const hovT = getStationHoverT("grpStn", st.key);
      const isHov = hovT > 0.02;
      ctx.beginPath();
      ctx.arc(sx, sy, 9.2 + 4.4 * hovT, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(0, 82, 165, ${(0.18 + 0.12 * hovT).toFixed(3)})`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(sx, sy, 6.4 + 2.4 * hovT, 0, Math.PI * 2);
      ctx.fillStyle = "#0052a5";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      const sq = 4.4 + 1.2 * hovT;
      ctx.fillRect(sx - sq / 2, sy - sq / 2, sq, sq);
      if (!state.interacting || isHov) {
        drawLabel(st.name, sx, sy, "#0052a5", isHov, { type: "grpStn", code: st.key, station: st }, hovT);
      }
    }

    // Draw saved attractions (group-colored GPS pins with smooth hover animation!)
    for (let i = 0; i < spots.length; i++) {
      const sp = spots[i];
      const sx = sp.x * k + tx;
      const sy = sp.y * k + ty;
      if (sx < -24 || sx > stageWidth + 24 || sy < 40 || sy > stageHeight + 24) continue;
      const hovT = getStationHoverT("grpSpot", sp.id);
      const isHov = hovT > 0.02;
      const spotCol = sp.color || "#c84b31";
      ctx.beginPath();
      ctx.arc(sx, sy, 9.5 + 3.8 * hovT, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(27, 45, 66, ${(0.14 + 0.10 * hovT).toFixed(3)})`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(sx, sy, 6.6 + 1.8 * hovT, 0, Math.PI * 2);
      ctx.fillStyle = spotCol;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(sx, sy, 2.2 + 0.4 * hovT, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      if (!state.interacting || isHov) {
        drawLabel(sp.label, sx, sy, isHov ? spotCol : "#1b2d42", isHov, { type: "grpSpot", code: sp.id, spot: sp }, hovT);
      }
    }
  }

  /* ==================== Dedicated Group Mode (Ultra-Clean Minimalist Basemap) ==================== */
  function renderGroupModeFrame() {
    clearRenderedLabelBoxes();
    const { k, tx, ty } = state.cam;
    const hover = state.hoverTarget;
    const fast = state.interacting || Boolean(state.animId);

    // 1. Calm mist-blue sea backdrop (zero visual clutter!)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = bgGradRail || "#dce8f0";
    ctx.fillRect(0, 0, stageWidth, stageHeight);

    // 2. Map-space transform
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * tx, dpr * ty);
    ctx.lineJoin = "bevel";
    ctx.lineCap = "butt";

    if (!fast && k < 5.0 && state.graticulePath) {
      ctx.save();
      ctx.strokeStyle = "rgba(36, 71, 110, 0.05)";
      ctx.lineWidth = 0.8 / k;
      ctx.setLineDash([3 / k, 5 / k]);
      ctx.stroke(state.graticulePath);
      ctx.restore();
    }

    const viewMinX = -tx / k;
    const viewMinY = -ty / k;
    const viewMaxX = (stageWidth - tx) / k;
    const viewMaxY = (stageHeight - ty) / k;

    // 3. Clean uniform warm-ivory Japan silhouette (NO noisy purple/rainbow prefecture fills!)
    ctx.fillStyle = "#f7f5ef";
    ctx.strokeStyle = "#d6d1c4";
    ctx.lineWidth = 0.85 / k;
    for (let i = 0; i < state.prefItems.length; i++) {
      const item = state.prefItems[i];
      const b = item.bbox;
      if (b[2] < viewMinX || b[0] > viewMaxX || b[3] < viewMinY || b[1] > viewMaxY) continue;
      ctx.fill(item.path2d);
      ctx.stroke(item.path2d);
    }

    const targetGroups = getGroupModeTargets();

    // 4. Clean Railway Layer in Group Mode:
    //    - Serving rail lines for saved stations (always crisp)
    //    - Nearby operating rail lines in viewport when zoomed in (k >= 10) for effortless trip context!
    if (state.showRailsLayer && state.railLoaded) {
      const servingLineIds = new Set();
      for (let gi = 0; gi < targetGroups.length; gi++) {
        const stns = targetGroups[gi].stationIds || [];
        for (let i = 0; i < stns.length; i++) {
          const sIdx = findStationIndexByKey(stns[i]);
          if (sIdx >= 0) {
            const sObj = state.railCompiledStations[sIdx];
            if (sObj) sObj.lines.forEach((lid) => servingLineIds.add(lid));
          }
        }
      }

      const logK = Math.log2(Math.max(1, k));

      // Subtle context railways in viewport when zoomed into an urban area (k >= 10)
      if (k >= 10) {
        for (let i = state.railCompiledLines.length - 1; i >= 0; i--) {
          const l = state.railCompiledLines[i];
          if (servingLineIds.has(l.id)) continue;
          const b = l.bbox;
          if (b[2] < viewMinX || b[0] > viewMaxX || b[3] < viewMinY || b[1] > viewMaxY) continue;
          const isShink = l.cat === "shinkansen";
          ctx.globalAlpha = isShink ? 0.55 : 0.38;
          ctx.strokeStyle = l.col;
          ctx.lineWidth = (isShink ? Math.min(3.4, 1.8 + logK * 0.35) : Math.min(2.2, 1.0 + logK * 0.25)) / k;
          ctx.stroke(l.path2d);
        }
      }

      // Crisp serving lines for the group's saved stations
      if (servingLineIds.size) {
        for (const lid of servingLineIds) {
          const l = state.railCompiledById.get(lid);
          if (!l) continue;
          const b = l.bbox;
          if (b[2] < viewMinX || b[0] > viewMaxX || b[3] < viewMinY || b[1] > viewMaxY) continue;
          ctx.globalAlpha = 0.85;
          ctx.strokeStyle = l.col;
          ctx.lineWidth = Math.min(3.4, 1.5 + logK * 0.42) / k;
          ctx.stroke(l.path2d);
        }
      }

      // Hovered rail line highlight when zoomed in
      if (hover && hover.type === "railLine") {
        const hl = state.railCompiledById.get(hover.id);
        if (hl) {
          ctx.globalAlpha = 1;
          ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
          ctx.lineWidth = 5.6 / k;
          ctx.stroke(hl.path2d);
          ctx.strokeStyle = hl.col;
          ctx.lineWidth = 3.2 / k;
          ctx.stroke(hl.path2d);
        }
      }
      ctx.globalAlpha = 1;
    }

    // 5. Screen-space subtle geographic labels + crisp Saved Stations & Saved Spots pins!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const mapFont = CANVAS_FONT_MAP[getActiveFontTheme()];
    const fScale = getActiveFontScale();

    if (!fast && k < 5.5) {
      const pFontPx = Math.min(12, Math.max(9.5, 10.5 * Math.pow(k, 0.18))) * fScale;
      ctx.font = `600 ${pFontPx}px ${mapFont}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.globalAlpha = Math.max(0.16, 0.36 - (k - 1) * 0.05);
      for (let i = 0; i < state.prefItems.length; i++) {
        const item = state.prefItems[i];
        if (item.code === "47") continue;
        const sx = item.labelPos[0] * k + tx;
        const sy = item.labelPos[1] * k + ty;
        if (sx < -40 || sx > stageWidth + 40 || sy < 50 || sy > stageHeight + 30) continue;
        const lbl = prefShortName(item.meta);
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
        ctx.strokeText(lbl, sx, sy);
        ctx.fillStyle = "#4b6075";
        ctx.fillText(lbl, sx, sy);
      }
      ctx.globalAlpha = 1;
    }

    // Saved Stations & Saved Attractions pins
    if (targetGroups.length) {
      drawGroupMapPins(targetGroups, k, tx, ty, hover);
    }

    // Commercial Passenger Airports Layer in Group Mode too!
    if (state.showAirportsLayer) {
      drawAirportsLayer(k, tx, ty, fast);
    }

    // Okinawa Inset when zoomed out
    if (k < 2.2) {
      drawOkinawaInset(hover && hover.type === "grpOkinawa", true);
    }
  }

  function hitTestGroupMode(sx, sy) {
    const { k, tx, ty } = state.cam;

    if (k < 2.2) {
      const box = getInsetBox();
      if (sx >= box.x && sx <= box.x + box.w && sy >= box.y && sy <= box.y + box.h) {
        return { type: "grpOkinawa", code: "47" };
      }
    }

    const apHitGrp = hitTestAirports(sx, sy);
    if (apHitGrp) return apHitGrp;

    const targetGroups = getGroupModeTargets();
    if (targetGroups.length) {
      const hitR = isMobileViewport() ? 18 : 13;
      const { spots, stations } = getGroupMapItems(targetGroups);
      for (let i = spots.length - 1; i >= 0; i--) {
        const sp = spots[i];
        const dx = sx - (sp.x * k + tx);
        const dy = sy - (sp.y * k + ty);
        if (dx * dx + dy * dy <= hitR * hitR) {
          return { type: "grpSpot", code: sp.id, spot: sp };
        }
      }
      for (let i = stations.length - 1; i >= 0; i--) {
        const st = stations[i];
        const dx = sx - (st.x * k + tx);
        const dy = sy - (st.y * k + ty);
        if (dx * dx + dy * dy <= hitR * hitR) {
          return { type: "grpStn", code: st.key, station: st };
        }
      }
    }

    // Check rendered spot / station / airport text labels too!
    const grpLblHit = hitTestRenderedLabels(sx, sy);
    if (grpLblHit) return grpLblHit;

    // Allow hovering nearby railway lines when zoomed in (k >= 10)
    if (state.showRailsLayer && state.railLoaded && k >= 10) {
      const mx = (sx - tx) / k;
      const my = (sy - ty) / k;
      const tol = (isMobileViewport() ? 12 : 8) / k;
      const tolSq = tol * tol;
      const candidates = state.railLineGrid
        ? state.railLineGrid.get(`${Math.floor(mx / RAIL_LINE_CELL)},${Math.floor(my / RAIL_LINE_CELL)}`) || []
        : [];
      let bestLine = null;
      let bestScore = Infinity;
      for (let i = 0; i < candidates.length; i++) {
        const l = candidates[i];
        const b = l.bbox;
        if (mx < b[0] - tol || mx > b[2] + tol || my < b[1] - tol || my > b[3] + tol) continue;
        let minD = tolSq;
        for (let sIdx = 0; sIdx < l.projSegs.length; sIdx++) {
          const pts = l.projSegs[sIdx];
          for (let j = 0; j < pts.length - 2; j += 2) {
            const d = distToSegmentSq(mx, my, pts[j], pts[j + 1], pts[j + 2], pts[j + 3]);
            if (d < minD) minD = d;
          }
        }
        if (minD < tolSq && minD < bestScore) {
          bestScore = minD;
          bestLine = l;
        }
      }
      if (bestLine) return { type: "railLine", id: bestLine.id, code: `l-${bestLine.id}` };
    } else {
      const railLblHitOff = hitTestRenderedLabels(sx, sy);
      if (railLblHitOff) return railLblHitOff;
    }

    return null;
  }

  function buildVisiblePinClusters(k, tx, ty) {
    const cKey = `${k}|${tx}|${ty}|${stageWidth}|${stageHeight}|${state.activePinsVer}`;
    if (state.pinClusterCache && state.pinClusterCache.key === cKey) {
      return state.pinClusterCache.clusters;
    }
    const clusters = [];
    const mergeDistSq = 20 * 20;
    for (let i = 0; i < state.activePins.length; i++) {
      const p = state.activePins[i];
      const sx = p.cx * k + tx;
      const sy = p.cy * k + ty;
      if (sx < -30 || sx > stageWidth + 30 || sy < 40 || sy > stageHeight + 30) continue;

      let merged = null;
      for (let j = 0; j < clusters.length; j++) {
        const c = clusters[j];
        const dx = sx - c.sx;
        const dy = sy - c.sy;
        if (dx * dx + dy * dy <= mergeDistSq) {
          merged = c;
          break;
        }
      }
      if (merged) {
        const n = merged.items.length;
        merged.sx = (merged.sx * n + sx) / (n + 1);
        merged.sy = (merged.sy * n + sy) / (n + 1);
        merged.items.push(p);
      } else {
        clusters.push({ sx, sy, items: [p] });
      }
    }
    state.pinClusterCache = { key: cKey, clusters };
    return clusters;
  }

  function drawActivePins(k, tx, ty, hover, fast = false) {
    const clusters = buildVisiblePinClusters(k, tx, ty);
    const ordered = clusters.slice().sort((a, b) => {
      const aAct = a.items.some((p) => state.selectedMuniCodes.has(p.muniCode)) ? 2 : 0;
      const bAct = b.items.some((p) => state.selectedMuniCodes.has(p.muniCode)) ? 2 : 0;
      const aHov = hover && hover.type === "pin" && a.items.some((p) => p.id === hover.code) ? 1 : 0;
      const bHov = hover && hover.type === "pin" && b.items.some((p) => p.id === hover.code) ? 1 : 0;
      return (aAct + aHov) - (bAct + bHov);
    });

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";

    const mapFont = CANVAS_FONT_MAP[getActiveFontTheme()];
    const fScale = getActiveFontScale();
    const lblPx = Math.round(10.8 * fScale * 10) / 10;
    const occupied = new Set();

    for (let i = 0; i < ordered.length; i++) {
      const c = ordered[i];
      const sx = c.sx;
      const sy = c.sy;
      const first = c.items[0];
      const count = c.items.length;
      const isBatch = c.items.some((p) => state.batchSelectedSpots.has(p.id));
      const isAct = c.items.some((p) => state.selectedMuniCodes.has(p.muniCode));
      const hovT = getStationHoverT("pin", first.id);
      const isHov = hovT > 0.02;

      // Outer halo
      ctx.beginPath();
      ctx.arc(sx, sy, ((isBatch || isAct) ? 13 : 11) + 2.8 * hovT, 0, Math.PI * 2);
      ctx.fillStyle = isBatch ? "rgba(29, 122, 101, 0.28)" : (isAct ? "rgba(36, 71, 110, 0.22)" : `rgba(200, 75, 49, ${(0.22 + 0.10 * hovT).toFixed(3)})`);
      ctx.fill();

      // Solid GPS pin dot
      const baseR = count > 1 ? ((isBatch || isAct) ? 9.5 : 8.5) : ((isBatch || isAct) ? 7.8 : 6.6);
      const r = baseR + 1.8 * hovT;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fillStyle = isBatch ? "#1d7a65" : (isAct ? "#24476e" : (hovT > 0.35 ? "#ad3a23" : "#c84b31"));
      ctx.fill();
      ctx.lineWidth = 1.9;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();

      if (count > 1) {
        ctx.font = `800 9.5px "Segoe UI", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#ffffff";
        ctx.fillText(String(count), sx, sy + 0.5);
      } else {
        // Crisp center GPS jewel dot
        ctx.beginPath();
        ctx.arc(sx, sy, 2.2 + 0.4 * hovT, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
      }

      // Non-overlapping exact attraction / cluster label with smooth hover pop animation!
      if (!fast || isAct || isHov) {
        const lbl = count > 1 ? `${first.shortLabel} +${count - 1}` : first.shortLabel;
        const ly = sy + (count > 1 ? 18.5 : 16.5) + (fScale - 1) * 5 + 1.8 * hovT;
        const gx = Math.floor(sx / 76);
        const gy = Math.floor(ly / 18);
        const key = `${gx},${gy}`;
        if (isAct || isHov || !occupied.has(key)) {
          occupied.add(key);
          drawAnimatedLabel(
            lbl,
            sx,
            ly,
            "center",
            `700 ${lblPx}px ${mapFont}`,
            lblPx,
            isAct ? "#24476e" : (hovT > 0.35 ? "#c84b31" : "#1b2d42"),
            "rgba(255, 255, 255, 0.96)",
            3.2,
            hovT,
            { type: "pin", code: first.id, muniCode: first.muniCode, cluster: c }
          );
        }
      }
    }
  }

  /* ==================== Freehand Lasso Region Draw (Spots + Railways + Stations) ==================== */
  function startLassoDraw() {
    if (state.appMode === "groups") {
      setAppMode("attractions");
    }
    state.pickingGpsForCustom = false;
    if (el.pickGpsBanner) el.pickGpsBanner.classList.add("hidden");
    state.lassoMode = true;
    state.lassoDrawing = false;
    state.lassoPoints = [];
    state.lassoPath2d = null;
    state.lassoBbox = null;
    state.lassoResults = null;
    state.hoverTarget = null;
    hideTooltip();
    canvas.classList.add("crosshair");
    if (el.btnLassoDraw) el.btnLassoDraw.classList.add("active");
    if (el.lassoBanner) el.lassoBanner.classList.remove("hidden");
    if (el.lassoBannerText) el.lassoBannerText.textContent = t("lasso.drawPrompt");
    if (el.btnLassoRedraw) el.btnLassoRedraw.classList.add("hidden");
    scheduleRender();
  }

  function clearLasso({ closePanel = true } = {}) {
    state.lassoMode = false;
    state.lassoDrawing = false;
    state.lassoPoints = [];
    state.lassoPath2d = null;
    state.lassoBbox = null;
    state.lassoResults = null;
    canvas.classList.remove("crosshair");
    if (el.btnLassoDraw) el.btnLassoDraw.classList.remove("active");
    if (el.lassoBanner) el.lassoBanner.classList.add("hidden");
    if (closePanel && state.mode === "lasso") {
      state.mode = state.selectedPrefCode ? "prefecture" : "japan";
      if (state.selectedPrefCode) renderPrefectureDrawer();
      else closeDrawer();
      updateBreadcrumb();
    }
    scheduleRender();
  }

  function rebuildLassoGeometryFromPoints() {
    if (state.lassoPoints.length < 3) {
      state.lassoPath2d = null;
      state.lassoBbox = null;
      return false;
    }
    const path = new Path2D();
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let i = 0; i < state.lassoPoints.length; i++) {
      const [px, py] = state.lassoPoints[i];
      if (i === 0) path.moveTo(px, py);
      else path.lineTo(px, py);
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    path.closePath();
    state.lassoPath2d = path;
    state.lassoBbox = [minX, minY, maxX, maxY];
    return true;
  }

  function computeLassoResults() {
    if (!state.lassoPath2d || !state.lassoBbox) return null;
    const lb = state.lassoBbox;
    const path = state.lassoPath2d;
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    // 1. Attractions inside the drawn polygon (exact GPS first, fallback centroid)
    const spots = [];
    const all = allAttractions();
    for (let i = 0; i < all.length; i++) {
      const a = all[i];
      let x, y;
      if (typeof a.lon === "number" && typeof a.lat === "number") {
        [x, y] = project(a.lon, a.lat);
      } else {
        const m = state.muniItemByCode.get(a.municipalityCode);
        if (!m) continue;
        [x, y] = m.centroid;
      }
      if (x < lb[0] || x > lb[2] || y < lb[1] || y > lb[3]) continue;
      if (ctx.isPointInPath(path, x, y)) {
        spots.push({
          id: a.id,
          att: a,
          x,
          y,
          label: shortenAttractionLabel(attrName(a)),
          fullName: attrName(a),
        });
      }
    }

    // 2. Operating Stations inside the drawn polygon (O(1) spatial-grid bounded!)
    const stations = [];
    if (state.railLoaded && state.railStationGrid) {
      const gx0 = Math.floor(lb[0] / RAIL_STN_CELL);
      const gx1 = Math.floor(lb[2] / RAIL_STN_CELL);
      const gy0 = Math.floor(lb[1] / RAIL_STN_CELL);
      const gy1 = Math.floor(lb[3] / RAIL_STN_CELL);
      const seenStns = new Set();
      for (let gx = gx0; gx <= gx1; gx++) {
        for (let gy = gy0; gy <= gy1; gy++) {
          const bucket = state.railStationGrid.get(`${gx},${gy}`);
          if (!bucket) continue;
          for (let i = 0; i < bucket.length; i++) {
            const s = bucket[i];
            if (seenStns.has(s.idx)) continue;
            if (s.x < lb[0] || s.x > lb[2] || s.y < lb[1] || s.y > lb[3]) continue;
            if (ctx.isPointInPath(path, s.x, s.y)) {
              seenStns.add(s.idx);
              stations.push(s);
            }
          }
        }
      }
      stations.sort((a, b) => b.lines.length - a.lines.length || a.name.localeCompare(b.name));
    }

    // 3. Operating Railway Lines passing through the drawn polygon
    const lines = [];
    if (state.railLoaded) {
      const stnLineIds = new Set();
      for (let i = 0; i < stations.length; i++) {
        stations[i].lines.forEach((lid) => stnLineIds.add(lid));
      }
      for (let i = 0; i < state.railCompiledLines.length; i++) {
        const l = state.railCompiledLines[i];
        const b = l.bbox;
        if (b[2] < lb[0] || b[0] > lb[2] || b[3] < lb[1] || b[1] > lb[3]) continue;
        let hit = stnLineIds.has(l.id);
        if (!hit) {
          outerSeg: for (let sIdx = 0; sIdx < l.projSegs.length; sIdx++) {
            const pts = l.projSegs[sIdx];
            for (let j = 0; j < pts.length; j += 2) {
              const px = pts[j], py = pts[j + 1];
              if (px >= lb[0] && px <= lb[2] && py >= lb[1] && py <= lb[3] && ctx.isPointInPath(path, px, py)) {
                hit = true;
                break outerSeg;
              }
            }
          }
        }
        if (hit) lines.push(l);
      }
    }

    state.lassoResults = { spots, lines, stations };
    return state.lassoResults;
  }

  function updateLassoBannerText() {
    const res = state.lassoResults;
    if (!res || !el.lassoBannerText) return;
    el.lassoBannerText.textContent = t("lasso.activeSummary", {
      spots: res.spots.length,
      lines: res.lines.length,
      stns: res.stations.length,
    });
  }

  async function finalizeLassoSelection() {
    state.lassoDrawing = false;
    state.lassoMode = false;
    canvas.classList.remove("crosshair");
    if (!rebuildLassoGeometryFromPoints()) {
      clearLasso({ closePanel: false });
      return;
    }

    // Ensure railway data & intersecting prefectures' approved community attractions are loaded!
    const lb = state.lassoBbox;
    const prefTasks = [];
    for (let i = 0; i < state.prefItems.length; i++) {
      const p = state.prefItems[i];
      const pb = p.bbox;
      if (pb[2] >= lb[0] && pb[0] <= lb[2] && pb[3] >= lb[1] && pb[1] <= lb[3]) {
        prefTasks.push(ensurePrefectureCommunityLoaded(p.code));
      }
    }
    if (!state.railLoaded) {
      prefTasks.push(ensureRailwayDataLoaded({ silent: true }));
    }
    if (prefTasks.length) {
      await Promise.all(prefTasks);
    }
    if (!state.lassoPath2d) return;

    const res = computeLassoResults();
    if (!res) return;
    state.lassoTab = res.spots.length ? "spots" : (res.lines.length ? "lines" : "stations");
    if (el.lassoBanner) el.lassoBanner.classList.remove("hidden");
    updateLassoBannerText();
    if (el.btnLassoRedraw) el.btnLassoRedraw.classList.remove("hidden");
    if (el.btnLassoDraw) el.btnLassoDraw.classList.add("active");

    openDrawer();
    renderLassoDrawer();
    zoomToBbox(state.lassoBbox, { drawerOpen: true, padding: 56, duration: 360 });
    scheduleRender();
  }

  function drawLassoOverlay(k, tx, ty, hover) {
    // 1. Live freehand drawing stroke
    if (state.lassoDrawing && state.lassoPoints.length >= 2) {
      ctx.save();
      ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * tx, dpr * ty);
      ctx.beginPath();
      for (let i = 0; i < state.lassoPoints.length; i++) {
        const [px, py] = state.lassoPoints[i];
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.fillStyle = "rgba(29, 122, 101, 0.14)";
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 4.5 / k;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.stroke();
      ctx.strokeStyle = "#1d7a65";
      ctx.lineWidth = 2.4 / k;
      if (k < 24) ctx.setLineDash([7 / k, 5 / k]);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (!state.lassoPath2d || !state.lassoBbox) return;
    const path = state.lassoPath2d;
    const viewMinX = -tx / k;
    const viewMinY = -ty / k;
    const viewMaxX = (stageWidth - tx) / k;
    const viewMaxY = (stageHeight - ty) / k;

    // 2. Map-space clean light highlight interior + strictly clipped operating railways inside the lasso!
    ctx.save();
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * tx, dpr * ty);
    ctx.fillStyle = "rgba(255, 254, 250, 0.42)";
    ctx.fill(path);
    ctx.fillStyle = "rgba(29, 122, 101, 0.05)";
    ctx.fill(path);

    if (state.showRailsLayer && state.railLoaded && state.lassoResults && state.lassoResults.lines.length) {
      const logK = Math.log2(Math.max(1, k));
      ctx.save();
      ctx.clip(path);
      ctx.lineJoin = "bevel";
      ctx.lineCap = "butt";
      const lines = state.lassoResults.lines;
      for (let i = lines.length - 1; i >= 0; i--) {
        const l = lines[i];
        const b = l.bbox;
        if (b[2] < viewMinX || b[0] > viewMaxX || b[3] < viewMinY || b[1] > viewMaxY) continue;
        const isShink = l.cat === "shinkansen";
        const px = isShink ? Math.min(4.4, 2.2 + logK * 0.55) : Math.min(2.8, 1.15 + logK * 0.36);
        ctx.globalAlpha = isShink ? 0.95 : 0.85;
        ctx.strokeStyle = l.col;
        ctx.lineWidth = px / k;
        ctx.stroke(l.path2d);
      }
      if (hover && hover.type === "regionRailLine") {
        const hl = state.railCompiledById.get(hover.id);
        if (hl) {
          ctx.globalAlpha = 1;
          ctx.strokeStyle = "rgba(255, 255, 255, 0.96)";
          ctx.lineWidth = 6.0 / k;
          ctx.stroke(hl.path2d);
          ctx.strokeStyle = hl.col;
          ctx.lineWidth = 3.4 / k;
          ctx.stroke(hl.path2d);
        }
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    // Crisp outer lasso boundary
    ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
    ctx.lineWidth = 4.4 / k;
    ctx.lineJoin = "round";
    ctx.stroke(path);
    ctx.strokeStyle = "#1d7a65";
    ctx.lineWidth = 2.2 / k;
    if (k < 24) ctx.setLineDash([7 / k, 4 / k]);
    ctx.stroke(path);
    if (k < 24) ctx.setLineDash([]);
    ctx.restore();

    // 3. Screen-space stations & exact GPS spots inside the lasso!
    if (!state.showSpotsLayer || !state.lassoResults) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const mapFont = CANVAS_FONT_MAP[getActiveFontTheme()];
    const fScale = getActiveFontScale();
    const lblPx = Math.round(10.8 * fScale * 10) / 10;
    const occupied = new Set();

    // Stations inside lasso
    const stns = state.lassoResults.stations;
    const maxStnDots = k >= 6 ? stns.length : Math.min(stns.length, 40);
    for (let i = 0; i < maxStnDots; i++) {
      const s = stns[i];
      const sx = s.x * k + tx;
      const sy = s.y * k + ty;
      if (sx < -20 || sx > stageWidth + 20 || sy < 40 || sy > stageHeight + 20) continue;
      const isHub = s.lines.length >= 2;
      const isBatch = state.batchSelectedStations.has(s.key);
      const hovT = getStationHoverT("lassoStation", s.idx);
      const isHov = hovT > 0.02;
      if (!isHub && !isBatch && !isHov && k < 7) continue;

      if (isHov) {
        ctx.beginPath();
        ctx.arc(sx, sy, 5.5 + 6.8 * hovT, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(0, 82, 165, ${(0.24 * hovT).toFixed(3)})`;
        ctx.fill();
      }
      const baseR = isHub ? 4.0 : 2.8;
      ctx.beginPath();
      ctx.arc(sx, sy, isBatch ? (5.8 + 1.4 * hovT) : (baseR + 3.2 * hovT), 0, Math.PI * 2);
      ctx.fillStyle = isBatch ? "#1d7a65" : (hovT > 0.35 ? "#0052a5" : "#ffffff");
      ctx.fill();
      ctx.lineWidth = (isBatch || hovT > 0.35) ? 2.1 : 1.6;
      ctx.strokeStyle = (isBatch || hovT > 0.35) ? "#ffffff" : "#0052a5";
      ctx.stroke();

      if (isBatch || isHov || (!state.interacting && (isHub || k >= 12))) {
        const key = `${Math.floor(sx / 70)},${Math.floor(sy / 18)}`;
        if (isBatch || isHov || !occupied.has(key)) {
          occupied.add(key);
          const stnLblPx = Math.round(9.8 * fScale * 10) / 10;
          drawAnimatedLabel(
            s.name,
            sx + 7 + 3 * hovT,
            sy,
            "left",
            `${isHov ? 700 : 600} ${stnLblPx}px ${mapFont}`,
            stnLblPx,
            isBatch ? "#1d7a65" : "#0052a5",
            "rgba(255, 255, 255, 0.95)",
            2.8,
            hovT,
            { type: "lassoStation", idx: s.idx, code: `ls-${s.idx}` }
          );
        }
      }
    }

    // Attractions inside lasso
    const spots = state.lassoResults.spots;
    for (let i = 0; i < spots.length; i++) {
      const sp = spots[i];
      const sx = sp.x * k + tx;
      const sy = sp.y * k + ty;
      if (sx < -24 || sx > stageWidth + 24 || sy < 40 || sy > stageHeight + 24) continue;
      const isBatch = state.batchSelectedSpots.has(sp.id);
      const hovT = getStationHoverT("lassoSpot", sp.id);
      const isHov = hovT > 0.02;

      ctx.beginPath();
      ctx.arc(sx, sy, (isBatch ? 12 : 9.5) + 3.2 * hovT, 0, Math.PI * 2);
      ctx.fillStyle = isBatch ? "rgba(29, 122, 101, 0.28)" : `rgba(200, 75, 49, ${(0.22 + 0.10 * hovT).toFixed(3)})`;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(sx, sy, (isBatch ? 7.6 : 6.4) + 1.8 * hovT, 0, Math.PI * 2);
      ctx.fillStyle = isBatch ? "#1d7a65" : (hovT > 0.35 ? "#ad3a23" : "#c84b31");
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(sx, sy, 2.2 + 0.4 * hovT, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();

      if (isBatch || isHov || !state.interacting) {
        const key = `${Math.floor(sx / 74)},${Math.floor((sy + 15) / 18)}`;
        if (isBatch || isHov || !occupied.has(key)) {
          occupied.add(key);
          drawAnimatedLabel(
            sp.label,
            sx,
            sy + 15.5 + 1.8 * hovT,
            "center",
            `700 ${lblPx}px ${mapFont}`,
            lblPx,
            isBatch ? "#1d7a65" : (hovT > 0.35 ? "#c84b31" : "#1b2d42"),
            "rgba(255, 255, 255, 0.96)",
            3.2,
            hovT,
            { type: "lassoSpot", code: sp.id, spot: sp }
          );
        }
      }
    }
  }

  function hitTestLasso(sx, sy) {
    if (!state.lassoPath2d || !state.lassoBbox || !state.lassoResults) return null;
    const { k, tx, ty } = state.cam;
    const hitR = isMobileViewport() ? 18 : 13;

    if (state.showSpotsLayer) {
      const spots = state.lassoResults.spots;
      for (let i = spots.length - 1; i >= 0; i--) {
        const sp = spots[i];
        const dx = sx - (sp.x * k + tx);
        const dy = sy - (sp.y * k + ty);
        if (dx * dx + dy * dy <= hitR * hitR) {
          return { type: "lassoSpot", code: sp.id, spot: sp };
        }
      }
      const stns = state.lassoResults.stations;
      const stnHitR = isMobileViewport() ? 15 : 11;
      for (let i = 0; i < stns.length; i++) {
        const s = stns[i];
        const dx = sx - (s.x * k + tx);
        const dy = sy - (s.y * k + ty);
        if (dx * dx + dy * dy <= stnHitR * stnHitR) {
          return { type: "lassoStation", idx: s.idx, code: `ls-${s.idx}` };
        }
      }
      const lassoLblHit = hitTestRenderedLabels(sx, sy, new Set(["lassoSpot", "lassoStation", "airport"]));
      if (lassoLblHit) return lassoLblHit;
    }

    const mx = (sx - tx) / k;
    const my = (sy - ty) / k;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (state.showRailsLayer && pointInBbox(mx, my, state.lassoBbox) && ctx.isPointInPath(state.lassoPath2d, mx, my)) {
      const tol = (isMobileViewport() ? 10 : 6.5) / k;
      const tolSq = tol * tol;
      let bestLine = null;
      let bestScore = Infinity;
      const lines = state.lassoResults.lines;
      for (let i = 0; i < lines.length; i++) {
        const l = lines[i];
        const b = l.bbox;
        if (mx < b[0] - tol || mx > b[2] + tol || my < b[1] - tol || my > b[3] + tol) continue;
        let minD = tolSq;
        for (let sIdx = 0; sIdx < l.projSegs.length; sIdx++) {
          const pts = l.projSegs[sIdx];
          for (let j = 0; j < pts.length - 2; j += 2) {
            const d = distToSegmentSq(mx, my, pts[j], pts[j + 1], pts[j + 2], pts[j + 3]);
            if (d < minD) minD = d;
          }
        }
        if (minD < tolSq) {
          const prioBoost = (RAIL_CAT_PRIORITY[l.cat] || 0) * (tolSq * 0.06);
          const score = minD - prioBoost;
          if (score < bestScore) { bestScore = score; bestLine = l; }
        }
      }
      if (bestLine) return { type: "regionRailLine", id: bestLine.id, code: `rl-${bestLine.id}` };
    }
    return null;
  }

  function renderLassoDrawer() {
    if (!state.lassoResults) return;
    state.mode = "lasso";
    el.districtStrip.classList.add("hidden");
    el.drawerBody.scrollTop = 0;
    if (el.drawerScrollWrap) el.drawerScrollWrap.scrollTop = 0;

    const { spots, lines, stations } = state.lassoResults;
    el.drawerKicker.textContent = t("lasso.drawerKicker");
    el.drawerTitle.textContent = `✏️ ${t("lasso.drawerTitle")}`;
    el.drawerSubtitle.textContent = t("lasso.drawerSub", {
      spots: spots.length,
      lines: lines.length,
      stns: stations.length,
    });

    let tabBody = "";
    if (state.lassoTab === "spots") {
      tabBody = spots.length
        ? spots.map((sp) => buildCardHtml(sp.att, true)).join("")
        : `<div class="guide-card"><div class="guide-icon">📍</div><p>${escapeHtml(t("lasso.emptySpots"))}</p></div>`;
    } else if (state.lassoTab === "lines") {
      tabBody = lines.length
        ? lines.slice(0, 80).map((l) => buildRailLineCardHtml(l)).join("")
        : `<div class="guide-card"><div class="guide-icon">🚅</div><p>${escapeHtml(t("lasso.emptyLines"))}</p></div>`;
    } else {
      tabBody = stations.length
        ? `<div class="rail-timeline" style="--line-col:#0052a5">${stations.slice(0, 120).map((s) => renderStationTimelineRowHtml(s.idx)).join("")}</div>`
        : `<div class="guide-card"><div class="guide-icon">🚉</div><p>${escapeHtml(t("lasso.emptyStations"))}</p></div>`;
    }

    el.drawerBody.innerHTML = `
      <div class="group-detail-bar">
        <button type="button" class="small-action-btn" id="btn-lasso-focus">⌖ ${escapeHtml(t("lasso.focusBtn"))}</button>
        <div class="group-detail-actions">
          <button type="button" class="group-icon-btn" id="btn-lasso-drawer-redraw">✏️ ${escapeHtml(t("lasso.redraw"))}</button>
          <button type="button" class="group-icon-btn danger" id="btn-lasso-drawer-clear">${escapeHtml(t("lasso.clear"))}</button>
        </div>
      </div>
      ${(spots.length || stations.length) ? `
        <button type="button" class="stn-group-btn active" id="btn-lasso-batch-all" style="margin-bottom:10px;">
          <span>${escapeHtml(t("lasso.batchAllBtn"))}</span>
        </button>
      ` : ""}
      <div class="rail-tab-row">
        <button type="button" class="rail-tab-btn${state.lassoTab === "spots" ? " active" : ""}" data-lasso-tab="spots">${escapeHtml(t("lasso.tabSpots", { n: spots.length }))}</button>
        <button type="button" class="rail-tab-btn${state.lassoTab === "lines" ? " active" : ""}" data-lasso-tab="lines">${escapeHtml(t("lasso.tabLines", { n: lines.length }))}</button>
        <button type="button" class="rail-tab-btn${state.lassoTab === "stations" ? " active" : ""}" data-lasso-tab="stations">${escapeHtml(t("lasso.tabStations", { n: stations.length }))}</button>
      </div>
      ${tabBody}
    `;

    document.getElementById("btn-lasso-focus").addEventListener("click", () => {
      if (state.lassoBbox) zoomToBbox(state.lassoBbox, { drawerOpen: true, padding: 56, duration: 340 });
    });
    document.getElementById("btn-lasso-drawer-redraw").addEventListener("click", () => startLassoDraw());
    document.getElementById("btn-lasso-drawer-clear").addEventListener("click", () => clearLasso({ closePanel: true }));
    const batchAllBtn = document.getElementById("btn-lasso-batch-all");
    if (batchAllBtn) {
      batchAllBtn.addEventListener("click", () => {
        spots.forEach((sp) => state.batchSelectedSpots.add(sp.id));
        stations.slice(0, 60).forEach((s) => {
          const sk = makeStationKey(s.idx);
          if (sk) state.batchSelectedStations.add(sk);
        });
        updateBatchBar();
        openGroupPickerModalBatch();
        scheduleRender();
      });
    }
    el.drawerBody.querySelectorAll("[data-lasso-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.lassoTab = btn.dataset.lassoTab;
        renderLassoDrawer();
      });
    });
    if (state.lassoTab === "spots") bindCardEvents(el.drawerBody);
    else if (state.lassoTab === "lines") {
      el.drawerBody.querySelectorAll("[data-rail-line]").forEach((card) => {
        card.addEventListener("click", (e) => {
          const lid = Number(card.dataset.railLine);
          const isMulti = Boolean(e.ctrlKey || e.metaKey);
          setAppMode("railway").then(() => selectRailLine(lid, { focus: true, multi: isMulti }));
        });
      });
    } else {
      el.drawerBody.querySelectorAll("[data-rail-stn]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          const idx = Number(btn.dataset.railStn);
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            toggleBatchStation(idx);
            return;
          }
          renderStationDetailInDrawer(idx, { mode: "lasso" });
        });
      });
      el.drawerBody.querySelectorAll("[data-batch-stn-idx]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          toggleBatchStation(Number(btn.dataset.batchStnIdx));
        });
      });
    }
  }

  /* -------------------- Ultra-Fast O(1) BBox-Pruned Hit Testing -------------------- */
  function pointInBbox(x, y, b) {
    return x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];
  }

  function hitTest(sx, sy) {
    if (state.lassoDrawing) return null;
    if (state.lassoPath2d && state.lassoResults) {
      const lHit = hitTestLasso(sx, sy);
      if (lHit) return lHit;
    }
    if (state.appMode === "railway") {
      return hitTestRailway(sx, sy);
    }
    if (state.appMode === "groups") {
      return hitTestGroupMode(sx, sy);
    }
    const { k, tx, ty } = state.cam;
    const isPrefMode = state.mode === "prefecture" && state.selectedPrefCode;
    const isMultiPrefMode = !isPrefMode && state.selectedPrefCodes.size > 0;

    // 1. Okinawa Inset in nationwide / zoomed-out multi-pref mode
    if (!isPrefMode && (!isMultiPrefMode || k < 2.2)) {
      const box = getInsetBox();
      if (
        sx >= box.x && sx <= box.x + box.w &&
        sy >= box.y && sy <= box.y + box.h
      ) {
        return { type: "inset", code: "47" };
      }
    }

    // 1b. Commercial Passenger Airports (always crisp & clickable when Airports layer is ON!)
    const apHit = hitTestAirports(sx, sy);
    if (apHit) return apHit;

    // 2. Active GPS attraction pins (works in BOTH single-prefecture AND Ctrl multi-prefecture mode!)
    if ((isPrefMode || isMultiPrefMode) && state.showSpotsLayer) {
      const hitR = isMobileViewport() ? 18 : 14;
      const clusters = buildVisiblePinClusters(k, tx, ty);
      for (let i = clusters.length - 1; i >= 0; i--) {
        const c = clusters[i];
        const dx = sx - c.sx;
        const dy = sy - c.sy;
        if (dx * dx + dy * dy <= hitR * hitR) {
          return { type: "pin", code: c.items[0].id, muniCode: c.items[0].muniCode, cluster: c };
        }
      }
    }

    // 3. Map-space hit-testing (with identity transform so DPR never skews isPointInPath)
    const mx = (sx - tx) / k;
    const my = (sy - ty) / k;
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    // 2b. District-Scoped Stations (Spots layer — stays in Regions Mode!) & Rendered Text Labels
    let clipTargetCache = null;
    let inClipTarget = false;
    if ((isPrefMode || isMultiPrefMode) && state.railLoaded && (state.showSpotsLayer || state.showRailsLayer)) {
      clipTargetCache = getDistrictClipTarget();
      inClipTarget = Boolean(
        clipTargetCache && pointInBbox(mx, my, clipTargetCache.bbox) && ctx.isPointInPath(clipTargetCache.path2d, mx, my)
      );
      if (inClipTarget && state.showSpotsLayer && clipTargetCache.stations.length && k >= 6) {
        const stnHitR = (isMobileViewport() ? 14 : 10) / k;
        const stnHitRSq = stnHitR * stnHitR;
        const stns = clipTargetCache.stations;
        let bestIdx = -1, bestD = stnHitRSq;
        for (let i = 0; i < stns.length; i++) {
          const s = stns[i];
          const d = (mx - s.x) * (mx - s.x) + (my - s.y) * (my - s.y);
          if (d < bestD) {
            bestD = d;
            bestIdx = s.idx;
          }
        }
        if (bestIdx !== -1) {
          return { type: "regionRailStation", idx: bestIdx, code: `rs-${bestIdx}` };
        }
      }
    }

    // 2c. Clicking/Hovering any rendered spot, station, or airport text label acts identically to clicking its dot!
    const regLblHit = hitTestRenderedLabels(sx, sy);
    if (regLblHit) return regLblHit;

    // 2d. District-clipped railway tracks via O(1) spatial grid (click jumps to Railway Mode)
    if (inClipTarget && state.showRailsLayer) {
          const tol = (isMobileViewport() ? 10 : 6.5) / k;
          const tolSq = tol * tol;
          const candidates = state.railLineGrid
            ? state.railLineGrid.get(`${Math.floor(mx / RAIL_LINE_CELL)},${Math.floor(my / RAIL_LINE_CELL)}`) || []
            : [];
          let bestLine = null;
          let bestScore = Infinity;
          for (let i = 0; i < candidates.length; i++) {
            const l = candidates[i];
            const b = l.bbox;
            if (mx < b[0] - tol || mx > b[2] + tol || my < b[1] - tol || my > b[3] + tol) continue;
            let minD = tolSq;
            for (let sIdx = 0; sIdx < l.projSegs.length; sIdx++) {
              const pts = l.projSegs[sIdx];
              for (let j = 0; j < pts.length - 2; j += 2) {
                const d = distToSegmentSq(mx, my, pts[j], pts[j + 1], pts[j + 2], pts[j + 3]);
                if (d < minD) minD = d;
              }
            }
            if (minD < tolSq) {
              const prioBoost = (RAIL_CAT_PRIORITY[l.cat] || 0) * (tolSq * 0.06);
              const score = minD - prioBoost;
              if (score < bestScore) {
                bestScore = score;
                bestLine = l;
              }
            }
          }
          if (bestLine) {
            return { type: "regionRailLine", id: bestLine.id, code: `rl-${bestLine.id}` };
          }
    }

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

  /* -------------------- Zero-Idle-CPU 60fps Station Hover Scale Animator -------------------- */
  function getStationHoverKey(hit) {
    if (!hit) return null;
    if (hit.type === "railStation" || hit.type === "regionRailStation" || hit.type === "lassoStation") {
      return `${hit.type}:${hit.idx}`;
    }
    if (hit.type === "grpStn" || hit.type === "airport" || hit.type === "pin" || hit.type === "grpSpot" || hit.type === "railSpot" || hit.type === "lassoSpot") {
      return `${hit.type}:${hit.code}`;
    }
    return null;
  }

  function getStationHoverT(type, id) {
    return state.stnHoverScales.get(`${type}:${id}`) || 0;
  }

  function stepStationHoverAnim() {
    state.stnHoverRaf = 0;
    const activeKey = getStationHoverKey(state.hoverTarget);
    if (activeKey && !state.stnHoverScales.has(activeKey)) {
      state.stnHoverScales.set(activeKey, 0);
    }
    let stillMoving = false;
    for (const [key, val] of Array.from(state.stnHoverScales.entries())) {
      const target = key === activeKey ? 1 : 0;
      const diff = target - val;
      if (Math.abs(diff) < 0.015) {
        if (target === 0) state.stnHoverScales.delete(key);
        else state.stnHoverScales.set(key, 1);
      } else {
        state.stnHoverScales.set(key, val + diff * 0.32);
        stillMoving = true;
      }
    }
    if (!renderQueued) {
      renderFrame();
    }
    if (stillMoving) {
      state.stnHoverRaf = requestAnimationFrame(stepStationHoverAnim);
    }
  }

  function triggerStationHoverAnim() {
    const activeKey = getStationHoverKey(state.hoverTarget);
    if (!activeKey && state.stnHoverScales.size === 0) return;
    if (activeKey && !state.stnHoverScales.has(activeKey)) {
      state.stnHoverScales.set(activeKey, 0);
    }
    if (!state.stnHoverRaf) {
      state.stnHoverRaf = requestAnimationFrame(stepStationHoverAnim);
    }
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
      if (u < 1) {
        renderFrame();
        state.animId = requestAnimationFrame(tick);
      } else {
        state.animId = 0;
        renderFrame();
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
    const scale = Math.max(0.9, Math.min(260, 0.88 / Math.max(dx / availW, dy / availH)));

    const centerX = (stageWidth - insets.right) / 2;
    const centerY = insets.top + (stageHeight - insets.top - insets.bottom) / 2;

    animateCameraTo(scale, centerX - scale * cx, centerY - scale * cy, duration);
  }

  function zoomAroundPoint(factor, sx, sy, animated = false) {
    const nextK = Math.max(0.85, Math.min(600, state.cam.k * factor));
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

    // Prefecture view only exists in Regions Mode (search & "show on map" can be used from Groups Mode)
    if (state.appMode !== "attractions") await setAppMode("attractions");

    state.mode = "prefecture";
    state.selectedPrefCode = prefCode;
    state.selectedPrefCodes.clear();
    state.selectedMuniCode = initialMuniCode;
    state.selectedMuniCodes.clear();
    if (initialMuniCode) state.selectedMuniCodes.add(initialMuniCode);
    state.selectedRegionStationIdx = null;
    state.selectedAirportIata = null;
    state.districtClipCache = null;
    state.includeIslands = false;
    state.showAllInPref = !initialMuniCode;
    state.hoverTarget = null;
    hideTooltip();

    el.app.classList.add("in-subview");
    el.regionBar.classList.add("fade-out");
    el.btnBackJapan.classList.remove("hidden");
    el.btnFavorites.classList.remove("active");
    if (el.btnGroups) el.btnGroups.classList.remove("active");
    if (el.searchWrap) el.searchWrap.classList.remove("mobile-open");

    const hasRemoteIslands = Array.isArray(pref.excludeCodesInFit) && pref.excludeCodesInFit.length > 0;
    el.btnToggleIslands.classList.toggle("hidden", !hasRemoteIslands);
    el.btnToggleIslands.querySelector("span").textContent = t("map.includeIslands");

    // Lazy-load ONLY this prefecture's sub-administrative districts & approved community attractions in parallel (cached!)
    // Also silently warm up railway data in background if Spots or Rails layer is ON (needed for district stations & tracks!)
    if ((state.showSpotsLayer || state.showRailsLayer) && !state.railLoaded && !state.railLoading) {
      ensureRailwayDataLoaded({ silent: true }).then(() => {
        if (state.appMode === "attractions" && state.mode === "prefecture") scheduleRender();
      });
    }
    loadCommunityInBackground([prefCode]);
    try {
      await ensurePrefectureMunisLoaded(prefCode);
    } catch (err) {
      console.error("Failed to load districts for pref", prefCode, err);
      if (state.appMode === "attractions" && state.mode === "prefecture" && state.selectedPrefCode === prefCode) {
        returnToJapan();
        showShareToast(t("map.loadFailed"));
      }
      return;
    }
    if (state.selectedPrefCode !== prefCode || state.mode !== "prefecture" || state.appMode !== "attractions") return;

    rebuildActivePins(prefCode);
    openDrawer();
    focusPrefectureCamera(prefCode);
    updateBreadcrumb();
    renderPrefectureDrawer();

    if (initialMuniCode) {
      selectMunicipality(initialMuniCode, { panToMuni: false });
    } else {
      el.mapHintText.textContent = t("map.hintPref", { name: prefName(pref) });
    }
    scheduleRender();
  }

  function updateAttractionHintText() {
    const selMunis = getActiveSelectedMuniItems();
    const pref = state.prefByCode.get(state.selectedPrefCode);
    if (selMunis.length > 1) {
      el.mapHintText.textContent = `${t("drawer.multiMunisTitle", { n: selMunis.length })} · ${t("map.multiCtrlTip")}`;
    } else if (selMunis.length === 1) {
      el.mapHintText.textContent = t("map.hintMuni", { name: formatMuniName(selMunis[0].props, selMunis[0].muniCode) });
    } else if (pref) {
      el.mapHintText.textContent = t("map.hintPref", { name: prefName(pref) });
    } else if (state.selectedPrefCodes.size > 0) {
      el.mapHintText.textContent = `${t("drawer.multiPrefsTitle", { n: state.selectedPrefCodes.size })} · ${t("map.multiCtrlTip")}`;
    } else {
      el.mapHintText.textContent = t("map.hintJapan");
    }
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

  /* -------------------- Select Sub-Administrative District (Single & Ctrl Multi-Select) -------------------- */
  function selectMunicipality(muniCode, opts = { panToMuni: true, multi: false }) {
    const m = state.muniItemByCode.get(muniCode);
    if (!m) return;

    state.selectedRegionStationIdx = null;
    state.selectedAirportIata = null;
    state.districtClipCache = null;
    if (opts.multi) {
      if (state.selectedMuniCodes.has(muniCode)) {
        state.selectedMuniCodes.delete(muniCode);
      } else {
        state.selectedMuniCodes.add(muniCode);
      }
      const remaining = Array.from(state.selectedMuniCodes);
      state.selectedMuniCode = remaining.length ? remaining[remaining.length - 1] : null;
      state.showAllInPref = remaining.length === 0;
    } else {
      state.selectedMuniCodes.clear();
      state.selectedMuniCodes.add(muniCode);
      state.selectedMuniCode = muniCode;
      state.showAllInPref = false;
    }

    const selMunis = getActiveSelectedMuniItems();
    if (opts.panToMuni && selMunis.length) {
      const b = selMunis.length === 1 ? m.bbox : unionBboxes(selMunis.map((item) => item.bbox));
      const dx = b[2] - b[0];
      const dy = b[3] - b[1];
      if (dx > 0 && dy > 0) {
        const cx = (b[0] + b[2]) / 2;
        const cy = (b[1] + b[3]) / 2;
        const insets = getViewportInsets(true);
        const availW = Math.max(200, stageWidth - insets.right - 64);
        const availH = Math.max(160, stageHeight - insets.top - insets.bottom - 40);
        const fitK = (selMunis.length === 1 ? 0.62 : 0.72) / Math.max(dx / availW, dy / availH);
        const targetK = selMunis.length === 1
          ? Math.max(state.cam.k, Math.min(fitK, 220))
          : Math.max(1.2, Math.min(fitK, 220));
        const centerX = (stageWidth - insets.right) / 2;
        const centerY = insets.top + (stageHeight - insets.top - insets.bottom) / 2;
        animateCameraTo(targetK, centerX - targetK * cx, centerY - targetK * cy, 300);
      }
    }

    openDrawer();
    updateBreadcrumb();
    renderPrefectureDrawer(); // also restores the header after an airport / station panel
    scheduleRender();
    updateAttractionHintText();
  }

  /* -------------------- Ctrl Multi-Select Prefectures (Works from Nationwide OR Single-Prefecture!) -------------------- */
  async function togglePrefMultiSelect(prefCode) {
    if (!state.prefByCode.has(prefCode)) return;

    // If user was already inside a single prefecture and Ctrl+clicked another prefecture, keep the 1st prefecture selected too!
    if (state.mode === "prefecture" && state.selectedPrefCode && state.selectedPrefCodes.size === 0) {
      state.selectedPrefCodes.add(state.selectedPrefCode);
    }

    if (state.selectedPrefCodes.has(prefCode)) {
      state.selectedPrefCodes.delete(prefCode);
    } else {
      state.selectedPrefCodes.add(prefCode);
    }

    state.selectedPrefCode = null;
    state.selectedMuniCode = null;
    state.selectedMuniCodes.clear();
    state.selectedRegionStationIdx = null;
    state.selectedAirportIata = null;
    state.districtClipCache = null;

    if (!state.selectedPrefCodes.size) {
      returnToJapan();
      return;
    }

    state.mode = "japan";
    el.app.classList.add("in-subview");
    el.regionBar.classList.add("fade-out");
    el.btnBackJapan.classList.remove("hidden");
    el.btnToggleIslands.classList.add("hidden");
    el.btnFavorites.classList.remove("active");
    if (el.btnGroups) el.btnGroups.classList.remove("active");

    // Silently warm up railways & lazy-load all selected prefectures' sub-districts + community spots in parallel!
    if ((state.showSpotsLayer || state.showRailsLayer) && !state.railLoaded && !state.railLoading) {
      ensureRailwayDataLoaded({ silent: true }).then(() => {
        if (state.appMode === "attractions" && state.selectedPrefCodes.size > 0) scheduleRender();
      });
    }
    const codes = Array.from(state.selectedPrefCodes);
    loadCommunityInBackground(codes);
    try {
      await Promise.all(codes.map((c) => ensurePrefectureMunisLoaded(c)));
    } catch (err) {
      console.error("Failed to load districts for prefs", codes, err);
      if (state.appMode === "attractions" && state.selectedPrefCodes.size > 0) {
        returnToJapan();
        showShareToast(t("map.loadFailed"));
      }
      return;
    }
    if (!state.selectedPrefCodes.size || state.mode !== "japan" || state.appMode !== "attractions") return;

    rebuildActivePins(Array.from(state.selectedPrefCodes));
    openDrawer();
    updateBreadcrumb();
    renderMultiPrefDrawer();
    if (state.selectedPrefCodes.size >= 2) {
      focusMultiSelectedPrefs(340);
    }
    updateAttractionHintText();
    scheduleRender();
  }

  function focusMultiSelectedPrefs(duration = 360) {
    const bboxes = [];
    for (const code of state.selectedPrefCodes) {
      const item = state.prefItemByCode.get(code);
      if (item) bboxes.push(item.mainBbox);
    }
    if (bboxes.length) {
      zoomToBbox(unionBboxes(bboxes), { drawerOpen: true, padding: 56, duration });
    }
  }

  function renderMultiPrefDrawer() {
    if (!state.selectedPrefCodes.size) return;
    const codes = Array.from(state.selectedPrefCodes);
    const prefs = codes.map((c) => state.prefByCode.get(c)).filter(Boolean);
    const combinedAtts = [];
    for (const c of codes) {
      combinedAtts.push(...getAttractionsByPref(c));
    }

    el.districtStrip.classList.add("hidden");
    el.drawerKicker.textContent = t("modes.attractions");
    el.drawerTitle.textContent = t("drawer.multiPrefsTitle", { n: prefs.length });
    el.drawerSubtitle.textContent = prefs.map((p) => prefName(p)).join(" · ");
    el.drawerBody.scrollTop = 0;
    if (el.drawerScrollWrap) el.drawerScrollWrap.scrollTop = 0;

    const chipsHtml = prefs.map((p) => `
      <span class="multi-sel-chip">
        <span class="multi-sel-chip-name" data-mp-enter="${escapeHtml(p.code)}">${escapeHtml(prefName(p))}</span>
        <button type="button" class="multi-sel-chip-x" data-mp-remove="${escapeHtml(p.code)}" title="移除">✕</button>
      </span>
    `).join("");

    el.drawerBody.innerHTML = `
      <div class="group-detail-bar">
        <button type="button" class="small-action-btn" id="btn-mp-focus">⌖ ${escapeHtml(t("drawer.multiFocusBtn"))}</button>
        <button type="button" class="group-icon-btn" id="btn-mp-clear">✕ ${escapeHtml(t("drawer.multiClearBtn"))}</button>
      </div>
      <div class="multi-sel-chips">${chipsHtml}</div>
      <div class="multi-ctrl-note">${escapeHtml(t("drawer.multiCtrlHint"))}</div>
      <div class="drawer-section-bar">
        <h3>${escapeHtml(t("drawer.multiSpotsHeading", { n: combinedAtts.length }))}</h3>
      </div>
      ${combinedAtts.length
        ? combinedAtts.map((a) => buildCardHtml(a, true)).join("")
        : `<div class="guide-card"><div class="guide-icon">🗾</div><p>${escapeHtml(t("rail.noNearbyAtts"))}</p></div>`}
    `;

    document.getElementById("btn-mp-focus").addEventListener("click", () => focusMultiSelectedPrefs(360));
    document.getElementById("btn-mp-clear").addEventListener("click", () => returnToJapan());
    el.drawerBody.querySelectorAll("[data-mp-enter]").forEach((sp) => {
      sp.addEventListener("click", () => selectPrefecture(sp.dataset.mpEnter));
    });
    el.drawerBody.querySelectorAll("[data-mp-remove]").forEach((btn) => {
      btn.addEventListener("click", () => togglePrefMultiSelect(btn.dataset.mpRemove));
    });
    bindCardEvents(el.drawerBody);
  }

  /* -------------------- Return to Nationwide View -------------------- */
  function returnToJapan() {
    state.mode = "japan";
    state.selectedPrefCode = null;
    state.selectedPrefCodes.clear();
    state.selectedMuniCode = null;
    state.selectedMuniCodes.clear();
    state.selectedRegionStationIdx = null;
    state.selectedAirportIata = null;
    state.districtClipCache = null;
    state.showAllInPref = false;
    state.activePins = [];
    state.activePinsVer++;
    state.pinClusterCache = null;
    state.hoverTarget = null;
    hideTooltip();

    el.app.classList.remove("in-subview");
    el.regionBar.classList.remove("fade-out");
    el.btnBackJapan.classList.add("hidden");
    el.btnToggleIslands.classList.add("hidden");
    el.btnFavorites.classList.remove("active");
    if (el.btnGroups) el.btnGroups.classList.remove("active");
    closeDrawer();

    updateBreadcrumb();
    if (state.activeRegion === "all") {
      resetToJapanCamera();
    } else {
      setRegionFilter(state.activeRegion);
    }

    el.mapHintText.textContent = t("map.hintJapan");
    scheduleRender();
  }

  /* -------------------- Canvas Pointer, Multi-Touch Pinch & Wheel -------------------- */
  function bindCanvasEvents() {
    canvas.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      cancelCameraAnim();
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      state.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (state.activePointers.size === 1) {
        if (state.lassoMode) {
          const { k, tx, ty } = state.cam;
          const mx = (e.clientX - canvasRect.left - tx) / k;
          const my = (e.clientY - canvasRect.top - ty) / k;
          state.lassoDrawing = true;
          state.lassoPoints = [[mx, my]];
          state.dragMoved = true;
          hideTooltip();
          scheduleRender();
          return;
        }
        state.dragging = true;
        state.dragMoved = false;
        state.dragStartX = e.clientX;
        state.dragStartY = e.clientY;
        state.dragLastX = e.clientX;
        state.dragLastY = e.clientY;
      } else if (state.activePointers.size === 2) {
        // Begin 2-finger pinch-to-zoom
        state.lassoDrawing = false;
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
      const sx = e.clientX - canvasRect.left;
      const sy = e.clientY - canvasRect.top;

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
        markInteracting();
        zoomAroundPoint(factor, midX - canvasRect.left, midY - canvasRect.top, false);
        return;
      }

      if (state.lassoDrawing) {
        const { k, tx, ty } = state.cam;
        const mx = (sx - tx) / k;
        const my = (sy - ty) / k;
        const last = state.lassoPoints[state.lassoPoints.length - 1];
        if (!last || Math.hypot((mx - last[0]) * k, (my - last[1]) * k) >= 4) {
          state.lassoPoints.push([mx, my]);
          scheduleRender();
        }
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
          markInteracting();
          state.cam.tx += dx;
          state.cam.ty += dy;
          scheduleRender();
        }
        return;
      }

      // Skip hover tooltips on touch pointers or active camera animation/interaction
      if (e.pointerType === "touch" || state.animId || state.interacting) return;

      // rAF-throttled hover hit-testing (max ~30Hz — eliminates 250Hz mousemove stutter!)
      pendingHoverEvt = { evt: e, sx, sy };
      if (hoverRaf) return;
      hoverRaf = requestAnimationFrame((now) => {
        hoverRaf = 0;
        const p = pendingHoverEvt;
        if (!p || state.dragging || state.animId || state.interacting) return;
        if (now - lastHoverCheckTs < 28) {
          if (state.hoverTarget) moveTooltip(p.evt);
          return;
        }
        lastHoverCheckTs = now;
        const hit = hitTest(p.sx, p.sy);
        if (!sameTarget(hit, state.hoverTarget)) {
          state.hoverTarget = hit;
          canvas.classList.toggle("pointer", !!hit);
          if (hit) {
            showTooltip(p.evt, buildTooltipHtml(hit));
          } else {
            hideTooltip();
          }
          triggerStationHoverAnim();
          scheduleRender();
        } else if (hit) {
          moveTooltip(p.evt);
        }
      });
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

      if (state.lassoDrawing) {
        state.dragging = false;
        state.dragMoved = false;
        if (e.type === "pointerup") {
          finalizeLassoSelection();
        } else {
          state.lassoDrawing = false;
        }
        return;
      }

      if (!wasTracked && !state.dragging) return;
      const wasDrag = state.dragMoved;
      state.dragging = false;
      state.dragMoved = false;
      canvas.classList.remove("dragging");

      if (!wasDrag && e.type === "pointerup") {
        const rect = canvas.getBoundingClientRect();
        const clickSx = e.clientX - rect.left;
        const clickSy = e.clientY - rect.top;
        if (state.pickingGpsForCustom) {
          const { k, tx, ty } = state.cam;
          const [lon, lat] = unproject((clickSx - tx) / k, (clickSy - ty) / k);
          finishMapGpsPick(lat, lon);
          return;
        }
        const hit = hitTest(clickSx, clickSy);
        handleCanvasClick(hit, { multi: Boolean(e.ctrlKey || e.metaKey) });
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
        triggerStationHoverAnim();
        scheduleRender();
      }
    });

    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      markInteracting();
      hideTooltip();
      const sx = e.clientX - canvasRect.left;
      const sy = e.clientY - canvasRect.top;
      const factor = Math.exp(-e.deltaY * 0.0018);
      zoomAroundPoint(factor, sx, sy, false);
    }, { passive: false });
  }

  function buildTooltipHtml(hit) {
    if (hit.type === "airport" && hit.airport) {
      const a = hit.airport;
      const pref = state.prefByCode.get(a.prefCode);
      const pName = pref ? prefName(pref) : "";
      return `
        <div class="tt-title">✈️ ${escapeHtml(airportName(a))} <span class="tt-ja">${escapeHtml(a.iata)}</span></div>
        <div class="tt-sub">${escapeHtml(pName ? `${pName} · ` : "")}${escapeHtml(airportTierLabel(a.tier))} · ${escapeHtml(a.icao)}</div>
        <div class="tt-badge">${escapeHtml(t("airport.tooltipCta"))}</div>
      `;
    }
    if (hit.type === "grpSpot" && hit.spot) {
      const a = hit.spot.att;
      return `
        <div class="tt-title">📍 ${escapeHtml(attrName(a))}</div>
        <div class="tt-sub">${escapeHtml(attrMuni(a))} · ${escapeHtml(attrCategory(a.category))}</div>
        <div class="tt-badge">${escapeHtml(t("drawer.cardCta"))}</div>
      `;
    }
    if (hit.type === "grpStn" && hit.station) {
      return `
        <div class="tt-title">🚉 ${escapeHtml(hit.station.name)}</div>
        <div class="tt-badge">${escapeHtml(t("map.tooltipSwitchToRailStn"))}</div>
      `;
    }
    if (hit.type === "lassoSpot" && hit.spot) {
      const a = hit.spot.att;
      return `
        <div class="tt-title">📍 ${escapeHtml(attrName(a))}</div>
        <div class="tt-sub">${escapeHtml(attrMuni(a))} · ${escapeHtml(attrCategory(a.category))}</div>
        <div class="tt-badge">${escapeHtml(t("drawer.cardCta"))}</div>
      `;
    }
    if (hit.type === "lassoStation") {
      const s = state.railCompiledStations[hit.idx];
      if (!s) return "";
      return `
        <div class="tt-title">🚉 ${escapeHtml(s.name)}</div>
        <div class="tt-badge">${escapeHtml(t("map.tooltipSwitchToRailStn"))}</div>
      `;
    }
    if (hit.type === "railSpot" && hit.spot) {
      const a = hit.spot.att;
      return `
        <div class="tt-title">📍 ${escapeHtml(attrName(a))}</div>
        <div class="tt-sub">${escapeHtml(attrMuni(a))} · ${escapeHtml(attrCategory(a.category))}</div>
        <div class="tt-badge">${escapeHtml(t("drawer.cardCta"))}</div>
      `;
    }
    if (hit.type === "regionRailLine") {
      const l = state.railCompiledById.get(hit.id);
      if (!l) return "";
      return `
        <div class="tt-title"><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${escapeHtml(l.col)};margin-right:6px"></span>${escapeHtml(l.name)}</div>
        <div class="tt-sub">${escapeHtml(l.op)} · ${escapeHtml(railCatLabel(l.cat))}</div>
        <div class="tt-badge">${escapeHtml(t("map.tooltipSwitchToRail"))}</div>
      `;
    }
    if (hit.type === "regionRailStation") {
      const s = state.railCompiledStations[hit.idx];
      if (!s) return "";
      return `
        <div class="tt-title">🚉 ${escapeHtml(s.name)}</div>
        <div class="tt-badge">${escapeHtml(t("map.tooltipSwitchToRailStn"))}</div>
      `;
    }
    if (hit.type === "railPref") {
      const p = state.prefByCode.get(hit.code);
      if (!p) return "";
      const cnt = getAttractionsByPref(p.code).length;
      const pTitle = prefName(p);
      const subJa = p.nameJa && p.nameJa !== pTitle ? ` <span class="tt-ja">${escapeHtml(p.nameJa)}</span>` : "";
      return `
        <div class="tt-title">🗾 ${escapeHtml(pTitle)}${subJa}</div>
        <div class="tt-badge">${escapeHtml(t("rail.tooltipSwitchToRegion", { n: cnt }))}</div>
      `;
    }
    if (hit.type === "railLine") {
      const l = state.railCompiledById.get(hit.id);
      if (!l) return "";
      return `
        <div class="tt-title"><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${escapeHtml(l.col)};margin-right:6px"></span>${escapeHtml(l.name)}</div>
        <div class="tt-sub">${escapeHtml(railCatLabel(l.cat))} · ${escapeHtml(railClassLabel(l.rc))}</div>
        <div class="tt-badge">${escapeHtml(t("rail.tooltipLineSub", { op: l.op, n: l.stns.length }))}</div>
      `;
    }
    if (hit.type === "railStation") {
      const s = state.railCompiledStations[hit.idx];
      if (!s) return "";
      return `
        <div class="tt-title">🚉 ${escapeHtml(s.name)}</div>
        <div class="tt-badge">${escapeHtml(t("rail.tooltipStationSub", { n: s.lines.length }))}</div>
      `;
    }
    if (hit.type === "railOkinawa") {
      return `
        <div class="tt-title">${escapeHtml(t("map.okinawaInsetTitle"))}</div>
        <div class="tt-badge">${escapeHtml(t("rail.okinawaRailSub"))}</div>
      `;
    }
    if (hit.type === "inset" || hit.type === "pref") {
      const p = state.prefByCode.get(hit.code);
      if (!p) return "";
      const cnt = getAttractionsByPref(p.code).length;
      const pTitle = prefName(p);
      const subJa = p.nameJa && p.nameJa !== pTitle ? ` <span class="tt-ja">${escapeHtml(p.nameJa)}</span>` : "";
      return `
        <div class="tt-title">${escapeHtml(pTitle)}${subJa}</div>
        <div class="tt-sub">${escapeHtml(prefTagline(p))}</div>
        <div class="tt-badge">${escapeHtml(t("map.tooltipPrefBadge", { n: cnt }))}</div>
      `;
    }
    if (hit.type === "pin" && hit.cluster) {
      const items = hit.cluster.items;
      if (items.length === 1) {
        const p = items[0];
        return `
          <div class="tt-title">📍 ${escapeHtml(p.name)}</div>
          <div class="tt-sub">${escapeHtml(p.muniName)} · ${escapeHtml(p.category)}</div>
          <div class="tt-badge">${escapeHtml(t("drawer.cardCta"))}</div>
        `;
      }
      const namesPreview = items.slice(0, 3).map((p) => p.shortLabel).join("、");
      return `
        <div class="tt-title">${escapeHtml(namesPreview)}${items.length > 3 ? "…" : ""}</div>
        <div class="tt-badge">${escapeHtml(t("map.tooltipMuniBadge", { n: items.length }))}</div>
      `;
    }
    if (hit.type === "muni") {
      const name = formatMuniName(hit.muni.props, hit.code);
      const cnt = getAttractionsByMuni(hit.code).length;
      const badge = cnt
        ? `<div class="tt-badge">${escapeHtml(t("map.tooltipMuniBadge", { n: cnt }))}</div>`
        : `<div class="tt-badge muted">${escapeHtml(t("map.tooltipMuniEmpty"))}</div>`;
      return `<div class="tt-title">${escapeHtml(name)}</div>${badge}`;
    }
    return "";
  }

  function handleCanvasClick(hit, opts = {}) {
    if (!hit) return;
    hideTooltip();
    const isMulti = Boolean(opts.multi);
    if (hit.type === "airport" && hit.airport) {
      selectAirport(hit.airport.iata, { pan: false });
      return;
    }
    if (hit.type === "grpSpot" && hit.spot) {
      openAttractionDetail(hit.spot.id);
      return;
    }
    if (hit.type === "grpStn" && hit.station) {
      const sk = hit.station.key;
      const openStn = () => {
        const sIdx = findStationIndexByKey(sk);
        if (sIdx >= 0) {
          openDrawer();
          renderStationDetailInDrawer(sIdx, { mode: "group" });
          scheduleRender();
        }
      };
      if (state.railLoaded) openStn();
      else ensureRailwayDataLoaded({ silent: true }).then(openStn);
      return;
    }
    if (hit.type === "lassoSpot" && hit.spot) {
      if (isMulti) toggleBatchSpot(hit.spot.id);
      else openAttractionDetail(hit.spot.id);
      return;
    }
    if (hit.type === "lassoStation") {
      if (isMulti) toggleBatchStation(hit.idx);
      else {
        openDrawer();
        renderStationDetailInDrawer(hit.idx, { mode: "lasso" });
        scheduleRender();
      }
      return;
    }
    if (hit.type === "railSpot" && hit.spot) {
      if (isMulti) {
        toggleBatchSpot(hit.spot.id);
      } else {
        openAttractionDetail(hit.spot.id);
      }
      return;
    }
    if (hit.type === "railOkinawa") {
      const yui = state.railCompiledLines.find((l) => l.name.includes("沖縄都市モノレール"));
      if (yui) selectRailLine(yui.id, { focus: true, multi: isMulti });
      return;
    }
    if (hit.type === "railStation") {
      if (isMulti) {
        toggleBatchStation(hit.idx);
      } else {
        selectRailStation(hit.idx, { pan: true });
      }
      return;
    }
    if (hit.type === "grpOkinawa") {
      const oki = state.prefItemByCode.get("47");
      if (oki) zoomToBbox(oki.mainBbox, { drawerOpen: !el.drawer.classList.contains("closed"), padding: 48, duration: 360 });
      return;
    }
    if (hit.type === "regionRailLine") {
      setAppMode("railway").then(() => selectRailLine(hit.id, { focus: true, multi: isMulti }));
      return;
    }
    if (hit.type === "regionRailStation") {
      if (isMulti) {
        toggleBatchStation(hit.idx);
      } else {
        // Stay cleanly inside Regions Mode and show Station Info right in the drawer!
        state.selectedRegionStationIdx = hit.idx;
        openDrawer();
        renderStationDetailInDrawer(hit.idx, { mode: "region" });
        scheduleRender();
      }
      return;
    }
    if (hit.type === "railPref") {
      const prefCode = hit.code;
      const clickMx = hit.mx;
      const clickMy = hit.my;
      const deepZoom = state.cam.k >= 10;
      setAppMode("attractions").then(async () => {
        await selectPrefecture(prefCode);
        if (deepZoom && typeof clickMx === "number" && typeof clickMy === "number" && state.selectedPrefCode === prefCode) {
          const munis = state.muniItemsByPref.get(prefCode) || [];
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          for (let i = munis.length - 1; i >= 0; i--) {
            const m = munis[i];
            if (pointInBbox(clickMx, clickMy, m.bbox) && ctx.isPointInPath(m.path2d, clickMx, clickMy)) {
              selectMunicipality(m.muniCode, { panToMuni: true });
              break;
            }
          }
        }
      });
      return;
    }
    if (hit.type === "railLine") {
      if (state.appMode === "groups") {
        setAppMode("railway").then(() => selectRailLine(hit.id, { focus: false, multi: isMulti }));
      } else {
        selectRailLine(hit.id, { focus: false, multi: isMulti });
      }
      return;
    }
    if (hit.type === "inset" || hit.type === "pref") {
      if (isMulti) {
        togglePrefMultiSelect(hit.code);
      } else {
        selectPrefecture(hit.code);
      }
    } else if (hit.type === "pin" && hit.cluster) {
      const items = hit.cluster.items;
      if (isMulti) {
        const allIn = items.every((p) => state.batchSelectedSpots.has(p.id));
        for (const p of items) {
          if (allIn) state.batchSelectedSpots.delete(p.id);
          else state.batchSelectedSpots.add(p.id);
        }
        updateBatchBar();
        scheduleRender();
      } else if (items.length === 1) {
        if (state.mode === "prefecture") selectMunicipality(items[0].muniCode, { panToMuni: false });
        openAttractionDetail(items[0].id);
      } else {
        if (state.mode === "prefecture") selectMunicipality(items[0].muniCode, { panToMuni: false });
        zoomAroundPoint(2.2, hit.cluster.sx, hit.cluster.sy, true);
      }
    } else if (hit.type === "muni") {
      selectMunicipality(hit.code, { panToMuni: true, multi: isMulti });
    }
  }

  /* -------------------- Breadcrumb -------------------- */
  function updateBreadcrumb() {
    const parts = [];
    if (state.appMode === "railway" && state.mode !== "favorites" && state.mode !== "groups") {
      const selLines = getActiveSelectedRailLines();
      const hasSel = selLines.length > 0 || state.selectedRailStationIdx != null;
      parts.push(`<button class="crumb-btn${!hasSel ? " active" : ""}" data-crumb="rail-all">${escapeHtml(t("rail.overviewTitle"))}</button>`);
      if (selLines.length === 1) {
        const l = selLines[0];
        parts.push(`<span class="crumb-sep">›</span>`);
        parts.push(`<button class="crumb-btn${state.selectedRailStationIdx == null ? " active" : ""}" data-crumb="rail-line">${escapeHtml(l.name)}</button>`);
      } else if (selLines.length >= 2) {
        parts.push(`<span class="crumb-sep">›</span>`);
        parts.push(`<button class="crumb-btn${state.selectedRailStationIdx == null ? " active" : ""}" data-crumb="rail-line">${escapeHtml(t("rail.multiLinesTitle", { n: selLines.length }))}</button>`);
      }
      if (state.selectedRailStationIdx != null) {
        const s = state.railCompiledStations[state.selectedRailStationIdx];
        if (s) {
          parts.push(`<span class="crumb-sep">›</span>`);
          parts.push(`<button class="crumb-btn active">${escapeHtml(s.name)}</button>`);
        }
      }
      el.breadcrumb.innerHTML = parts.join("");
      el.breadcrumb.querySelectorAll("[data-crumb='rail-all']").forEach((b) =>
        b.addEventListener("click", () => {
          state.selectedRailLineId = null;
          state.selectedRailLineIds.clear();
          state.selectedRailStationIdx = null;
          renderRailwayDrawer();
          updateBreadcrumb();
          updateRailHintText();
          resetToJapanCamera();
        })
      );
      el.breadcrumb.querySelectorAll("[data-crumb='rail-line']").forEach((b) =>
        b.addEventListener("click", () => {
          state.selectedRailStationIdx = null;
          renderRailwayDrawer();
          updateBreadcrumb();
          scheduleRender();
        })
      );
      return;
    }

    if (state.appMode === "groups") {
      const activeGrp = state.selectedGroupId ? state.groups.find((g) => g.id === state.selectedGroupId) : null;
      parts.push(`<button class="crumb-btn${!activeGrp ? " active" : ""}" data-crumb="groups-all">${escapeHtml(t("modes.groups"))}</button>`);
      if (activeGrp) {
        parts.push(`<span class="crumb-sep">›</span>`);
        parts.push(`<button class="crumb-btn active">${escapeHtml(activeGrp.name)}</button>`);
      }
      el.breadcrumb.innerHTML = parts.join("");
      el.breadcrumb.querySelectorAll("[data-crumb='groups-all']").forEach((b) =>
        b.addEventListener("click", () => {
          state.selectedGroupId = null;
          state.activeGroupMapFilterId = null;
          renderGroupModeBar();
          renderGroupsDrawer();
          focusGroupModeCamera(null, 320);
          scheduleRender();
        })
      );
      return;
    }

    parts.push(`<button class="crumb-btn${state.mode === "japan" ? " active" : ""}" data-crumb="japan">${escapeHtml(t("breadcrumb.japan"))}</button>`);

    if (state.mode === "favorites") {
      parts.push(`<span class="crumb-sep">›</span>`);
      parts.push(`<button class="crumb-btn active">${escapeHtml(t("breadcrumb.favorites"))}</button>`);
    } else if (state.mode === "groups") {
      parts.push(`<span class="crumb-sep">›</span>`);
      const activeGrp = state.selectedGroupId ? state.groups.find((g) => g.id === state.selectedGroupId) : null;
      parts.push(`<button class="crumb-btn${!activeGrp ? " active" : ""}" data-crumb="groups">${escapeHtml(t("breadcrumb.groups"))}</button>`);
      if (activeGrp) {
        parts.push(`<span class="crumb-sep">›</span>`);
        parts.push(`<button class="crumb-btn active">${escapeHtml(activeGrp.name)}</button>`);
      }
    } else if (state.selectedPrefCode) {
      const pref = state.prefByCode.get(state.selectedPrefCode);
      const selMunis = getActiveSelectedMuniItems();
      parts.push(`<span class="crumb-sep">›</span>`);
      parts.push(`<button class="crumb-btn${selMunis.length === 0 ? " active" : ""}" data-crumb="pref">${escapeHtml(prefName(pref))}</button>`);

      if (selMunis.length === 1) {
        const mName = formatMuniName(selMunis[0].props, selMunis[0].muniCode);
        parts.push(`<span class="crumb-sep">›</span>`);
        parts.push(`<button class="crumb-btn active">${escapeHtml(mName)}</button>`);
      } else if (selMunis.length >= 2) {
        parts.push(`<span class="crumb-sep">›</span>`);
        parts.push(`<button class="crumb-btn active">${escapeHtml(t("drawer.multiMunisTitle", { n: selMunis.length }))}</button>`);
      }
    } else if (state.selectedPrefCodes.size > 0) {
      parts.push(`<span class="crumb-sep">›</span>`);
      parts.push(`<button class="crumb-btn active">${escapeHtml(t("drawer.multiPrefsTitle", { n: state.selectedPrefCodes.size }))}</button>`);
    }

    el.breadcrumb.innerHTML = parts.join("");
    el.breadcrumb.querySelectorAll("[data-crumb='japan']").forEach((b) =>
      b.addEventListener("click", returnToJapan)
    );
    el.breadcrumb.querySelectorAll("[data-crumb='groups']").forEach((b) =>
      b.addEventListener("click", () => {
        state.selectedGroupId = null;
        renderGroupsDrawer();
      })
    );
    el.breadcrumb.querySelectorAll("[data-crumb='pref']").forEach((b) =>
      b.addEventListener("click", () => {
        if (state.selectedPrefCode) {
          state.selectedMuniCode = null;
          state.selectedMuniCodes.clear();
          state.selectedRegionStationIdx = null;
          state.selectedAirportIata = null;
          state.districtClipCache = null;
          state.showAllInPref = true;
          focusPrefectureCamera(state.selectedPrefCode);
          updateBreadcrumb();
          renderPrefectureDrawer();
          updateAttractionHintText();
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
      if (el.btnSheetExpand) el.btnSheetExpand.textContent = t("drawer.sheetExpand");
      if (el.btnSheetPeek) {
        el.btnSheetPeek.textContent = t("drawer.sheetShowList");
        el.btnSheetPeek.classList.add("accent");
      }
    } else if (sheetState === "expanded") {
      el.drawer.classList.add("expanded");
      el.app.classList.add("mobile-sheet-expanded");
      if (el.btnSheetExpand) el.btnSheetExpand.textContent = t("drawer.sheetHalf");
      if (el.btnSheetPeek) {
        el.btnSheetPeek.textContent = t("drawer.sheetPeek");
        el.btnSheetPeek.classList.remove("accent");
      }
    } else {
      el.app.classList.add("mobile-sheet-open");
      if (el.btnSheetExpand) el.btnSheetExpand.textContent = t("drawer.sheetExpand");
      if (el.btnSheetPeek) {
        el.btnSheetPeek.textContent = t("drawer.sheetPeek");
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

    el.drawerKicker.textContent = t("drawer.prefHeader", {
      region: prefRegion(pref),
      capital: prefCapital(pref),
    });
    el.drawerTitle.textContent = prefName(pref);
    el.drawerSubtitle.textContent = prefTagline(pref);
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
          name: m ? formatMuniName(m.props, a.municipalityCode) : attrMuni(a),
          count: 0,
        });
      }
      groups.get(a.municipalityCode).count += 1;
    }

    el.btnShowAllPref.textContent = state.selectedMuniCodes.size > 0
      ? t("drawer.viewAllPref", { n: prefAtts.length })
      : t("drawer.allPrefCount", { n: prefAtts.length });

    el.districtChips.innerHTML = Array.from(groups.values())
      .map(
        (g) => `
          <button class="dist-chip${state.selectedMuniCodes.has(g.code) ? " active" : ""}" data-muni="${g.code}">
            ${escapeHtml(g.name)}<span class="cnt">(${g.count})</span>
          </button>
        `
      )
      .join("");

    el.districtChips.querySelectorAll(".dist-chip").forEach((btn) => {
      btn.addEventListener("click", (e) =>
        selectMunicipality(btn.dataset.muni, { panToMuni: true, multi: Boolean(e.ctrlKey || e.metaKey) })
      );
    });
  }

  function renderDrawerCards() {
    if (!state.selectedPrefCode) return;
    el.drawerBody.scrollTop = 0;
    if (el.drawerScrollWrap) el.drawerScrollWrap.scrollTop = 0;
    const pref = state.prefByCode.get(state.selectedPrefCode);
    const selMunis = getActiveSelectedMuniItems();

    if (selMunis.length >= 2) {
      const combined = [];
      for (const m of selMunis) {
        combined.push(...getAttractionsByMuni(m.muniCode));
      }
      const chipsHtml = selMunis.map((m) => {
        const mName = formatMuniName(m.props, m.muniCode);
        return `
          <span class="multi-sel-chip">
            <span class="multi-sel-chip-name" data-mm-solo="${escapeHtml(m.muniCode)}">${escapeHtml(mName)}</span>
            <button type="button" class="multi-sel-chip-x" data-mm-remove="${escapeHtml(m.muniCode)}" title="移除">✕</button>
          </span>
        `;
      }).join("");

      el.drawerBody.innerHTML = `
        <div class="group-detail-bar">
          <button type="button" class="small-action-btn" id="btn-mm-focus">⌖ ${escapeHtml(t("drawer.multiFocusBtn"))}</button>
          <button type="button" class="group-icon-btn" id="btn-mm-clear">✕ ${escapeHtml(t("drawer.multiClearBtn"))}</button>
        </div>
        <div class="multi-sel-chips">${chipsHtml}</div>
        <div class="multi-ctrl-note">${escapeHtml(t("drawer.multiCtrlHint"))}</div>
        <div class="drawer-section-bar">
          <h3>${escapeHtml(t("drawer.multiSpotsHeading", { n: combined.length }))}</h3>
        </div>
        ${combined.length
          ? combined.map((a) => buildCardHtml(a)).join("")
          : `<div class="guide-card"><div class="guide-icon">🗺️</div><p>${escapeHtml(t("drawer.muniEmptyDesc"))}</p></div>`}
      `;

      document.getElementById("btn-mm-focus").addEventListener("click", () => {
        zoomToBbox(unionBboxes(selMunis.map((m) => m.bbox)), { drawerOpen: true, padding: 48, duration: 340 });
      });
      document.getElementById("btn-mm-clear").addEventListener("click", () => {
        state.selectedMuniCode = null;
        state.selectedMuniCodes.clear();
        state.districtClipCache = null;
        state.showAllInPref = true;
        focusPrefectureCamera(state.selectedPrefCode);
        updateBreadcrumb();
        renderDistrictChips();
        renderDrawerCards();
        scheduleRender();
      });
      el.drawerBody.querySelectorAll("[data-mm-solo]").forEach((sp) => {
        sp.addEventListener("click", () => selectMunicipality(sp.dataset.mmSolo, { panToMuni: true, multi: false }));
      });
      el.drawerBody.querySelectorAll("[data-mm-remove]").forEach((btn) => {
        btn.addEventListener("click", () => selectMunicipality(btn.dataset.mmRemove, { panToMuni: false, multi: true }));
      });
      bindCardEvents(el.drawerBody);
    } else if (state.selectedMuniCode) {
      const m = state.muniItemByCode.get(state.selectedMuniCode);
      const mName = m ? formatMuniName(m.props, state.selectedMuniCode) : state.selectedMuniCode;
      const list = getAttractionsByMuni(state.selectedMuniCode);

      if (!list.length) {
        el.drawerBody.innerHTML = `
          <div class="guide-card">
            <div class="guide-icon">🗺️</div>
            <h4>${escapeHtml(t("drawer.muniEmptyTitle", { name: mName }))}</h4>
            <p>${escapeHtml(t("drawer.muniEmptyDesc"))}</p>
            <button class="primary-btn" id="btn-empty-add">${escapeHtml(t("drawer.muniEmptyAddBtn", { name: mName }))}</button>
          </div>
        `;
        document.getElementById("btn-empty-add").addEventListener("click", () =>
          openCustomModal(state.selectedPrefCode, state.selectedMuniCode, mName)
        );
        return;
      }

      el.drawerBody.innerHTML = `
        <div class="drawer-section-bar">
          <h3>${escapeHtml(t("drawer.muniListHeading", { name: mName, n: list.length }))}</h3>
          <button class="small-action-btn" id="btn-muni-add">${escapeHtml(t("drawer.muniAddBtn"))}</button>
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
          <h3>${escapeHtml(t("drawer.prefListHeading", { name: prefName(pref), n: list.length }))}</h3>
        </div>
        <p style="font-size:12.5px;color:var(--ink-muted);margin-top:-6px;line-height:1.5;">
          ${escapeHtml(t("drawer.prefListTip"))}
        </p>
        ${list.map((a) => buildCardHtml(a)).join("")}
      `;
      bindCardEvents(el.drawerBody);
    }
  }

  /* Re-renders the open prefecture list after background data changes, without covering an airport / station
     panel or a different mode, and without losing the scroll position. */
  function refreshPrefectureCards() {
    if (state.appMode !== "attractions" || el.drawer.classList.contains("closed")) return;
    if (state.selectedAirportIata || state.selectedRegionStationIdx != null) return;
    const isPref = state.mode === "prefecture" && state.selectedPrefCode;
    if (!isPref && !(state.mode === "japan" && state.selectedPrefCodes.size > 0)) return;
    const bodyTop = el.drawerBody.scrollTop;
    const wrapTop = el.drawerScrollWrap ? el.drawerScrollWrap.scrollTop : 0;
    if (isPref) {
      renderDistrictChips();
      renderDrawerCards();
    } else {
      renderMultiPrefDrawer();
    }
    el.drawerBody.scrollTop = bodyTop;
    if (el.drawerScrollWrap) el.drawerScrollWrap.scrollTop = wrapTop;
  }

  /* Leaves the Favorites panel and restores whatever the current mode was showing underneath it. */
  function leaveFavoritesPanel() {
    el.btnFavorites.classList.remove("active");
    if (state.appMode === "railway") {
      state.mode = "japan";
      el.app.classList.remove("in-subview");
      renderRailwayDrawer();
      updateRailHintText();
    } else if (state.appMode === "groups") {
      renderGroupsDrawer();
    } else if (state.selectedPrefCode) {
      state.mode = "prefecture";
      renderPrefectureDrawer();
    } else if (state.selectedPrefCodes.size > 0) {
      state.mode = "japan";
      renderMultiPrefDrawer();
    } else {
      returnToJapan();
      return;
    }
    updateBreadcrumb();
    scheduleRender();
  }

  function renderFavoritesDrawer() {
    state.mode = "favorites";
    el.app.classList.add("in-subview");
    el.btnFavorites.classList.add("active");
    if (el.btnGroups) el.btnGroups.classList.remove("active");
    el.drawerKicker.textContent = t("favorites.kicker");
    el.drawerTitle.textContent = t("favorites.title");
    el.drawerSubtitle.textContent = t("favorites.subtitle", { n: state.favorites.size });
    el.districtStrip.classList.add("hidden");
    openDrawer();
    updateBreadcrumb();

    const favList = allAttractions().filter((a) => state.favorites.has(a.id));
    const favActionBar = `
      <div class="share-action-row">
        ${favList.length ? `
          <button type="button" class="share-btn primary" id="btn-fav-share-link">${escapeHtml(t("share.copyLinkBtn"))}</button>
          <button type="button" class="share-btn" id="btn-fav-export-json">${escapeHtml(t("share.exportJsonBtn"))}</button>
          <button type="button" class="share-btn" id="btn-fav-export-kml">${escapeHtml(t("share.exportKmlBtn"))}</button>
        ` : ""}
        <button type="button" class="share-btn" id="btn-fav-import-json">${escapeHtml(t("share.importJsonBtn"))}</button>
      </div>
    `;
    if (!favList.length) {
      el.drawerBody.innerHTML = `
        ${favActionBar}
        <div class="guide-card">
          <div class="guide-icon">❤️</div>
          <h4>${escapeHtml(t("favorites.emptyTitle"))}</h4>
          <p>${escapeHtml(t("favorites.emptyDesc"))}</p>
        </div>
      `;
      const impBtn = document.getElementById("btn-fav-import-json");
      if (impBtn) impBtn.addEventListener("click", triggerTripJsonImport);
      return;
    }

    el.drawerBody.innerHTML = favActionBar + favList.map((a) => buildCardHtml(a, true)).join("");
    const favIds = favList.map((a) => a.id);
    const shareFavBtn = document.getElementById("btn-fav-share-link");
    if (shareFavBtn) {
      shareFavBtn.addEventListener("click", () =>
        shareTripAsLink({ title: t("share.myFavsTitle"), color: "#c84b31", attractionIds: favIds, stationIds: [] })
      );
    }
    const expFavJson = document.getElementById("btn-fav-export-json");
    if (expFavJson) {
      expFavJson.addEventListener("click", () =>
        exportTripAsJson({ title: t("share.myFavsTitle"), color: "#c84b31", attractionIds: favIds, stationIds: [], includeAllCustom: true })
      );
    }
    const expFavKml = document.getElementById("btn-fav-export-kml");
    if (expFavKml) {
      expFavKml.addEventListener("click", () =>
        exportTripAsKml({ title: t("share.myFavsTitle"), attractionIds: favIds, stationIds: [] })
      );
    }
    const impFavBtn = document.getElementById("btn-fav-import-json");
    if (impFavBtn) impFavBtn.addEventListener("click", triggerTripJsonImport);
    bindCardEvents(el.drawerBody);
  }

  function formatBatchSummary() {
    const a = state.batchSelectedSpots.size;
    const s = state.batchSelectedStations.size;
    if (a && s) return t("groups.countMixed", { a, s });
    if (s) return t("groups.countStations", { n: s });
    return t("groups.countSpots", { n: a });
  }

  function updateBatchBar() {
    const total = state.batchSelectedSpots.size + state.batchSelectedStations.size;
    if (el.batchGroupBar) {
      el.batchGroupBar.classList.toggle("hidden", total === 0);
      if (total > 0 && el.batchBarText) {
        el.batchBarText.textContent = t("groups.batchSelected", { summary: formatBatchSummary() });
      }
    }
    // Live-sync visible attraction cards & station checkboxes in drawer without resetting scroll!
    if (el.drawerBody) {
      el.drawerBody.querySelectorAll(".attraction-card[data-aid]").forEach((card) => {
        const on = state.batchSelectedSpots.has(card.dataset.aid);
        card.classList.toggle("batch-selected", on);
        const btn = card.querySelector("[data-batch-aid]");
        if (btn) {
          btn.classList.toggle("active", on);
          btn.textContent = on ? t("groups.batchSelectedCard") : t("groups.batchSelectCard");
        }
      });
      el.drawerBody.querySelectorAll("[data-batch-stn-idx]").forEach((btn) => {
        const sk = makeStationKey(Number(btn.dataset.batchStnIdx));
        const on = state.batchSelectedStations.has(sk);
        btn.classList.toggle("active", on);
        btn.textContent = on ? "✓" : "＋";
      });
      const stnDetailBatch = document.getElementById("btn-stn-batch-toggle");
      if (stnDetailBatch && stnDetailBatch.dataset.stnKey) {
        const on = state.batchSelectedStations.has(stnDetailBatch.dataset.stnKey);
        stnDetailBatch.classList.toggle("active", on);
        stnDetailBatch.textContent = on ? t("groups.batchSelectedCard") : `+ ${t("groups.batchSelectCard")}`;
      }
    }
  }

  function toggleBatchSpot(aid) {
    if (!aid) return;
    if (state.batchSelectedSpots.has(aid)) state.batchSelectedSpots.delete(aid);
    else state.batchSelectedSpots.add(aid);
    updateBatchBar();
    scheduleRender();
  }

  function toggleBatchStation(stnIdx) {
    const sk = makeStationKey(stnIdx);
    if (!sk) return;
    if (state.batchSelectedStations.has(sk)) state.batchSelectedStations.delete(sk);
    else state.batchSelectedStations.add(sk);
    updateBatchBar();
    scheduleRender();
  }

  function clearBatchSelection() {
    state.batchSelectedSpots.clear();
    state.batchSelectedStations.clear();
    updateBatchBar();
    scheduleRender();
  }

  function buildCardHtml(att, showPref = false, groupIdForRemove = null) {
    const imgs = getAttractionImages(att);
    const cover = imgs[0];
    const isFav = state.favorites.has(att.id);
    const isBatchSel = state.batchSelectedSpots.has(att.id);
    const inGroups = getGroupsContainingAttraction(att.id);
    const pref = state.prefByCode.get(att.prefCode);
    const aName = attrName(att);
    const aSub = attrSubName(att);
    const aMuni = attrMuni(att);
    const aCat = attrCategory(att.category);
    const aTagline = attrTagline(att);
    const locLabel = showPref && pref ? `${prefName(pref)} · ${aMuni}` : aMuni;
    const grpTitle = inGroups.length ? t("groups.inGroupsCount", { n: inGroups.length }) : t("groups.addToGroup");

    const groupFooterHtml = groupIdForRemove
      ? `
        <div class="group-remove-row">
          <button type="button" class="group-jump-btn" data-jump-aid="${escapeHtml(att.id)}">📍 ${escapeHtml(t("groups.showOnMap"))}</button>
          <button type="button" class="group-remove-btn" data-remove-gid="${escapeHtml(groupIdForRemove)}" data-remove-aid="${escapeHtml(att.id)}">${escapeHtml(t("groups.removeFromGroup"))}</button>
        </div>
      `
      : `
        <div class="card-footer-cta">
          <span>${escapeHtml(t("drawer.cardCta"))}</span>
          <button type="button" class="card-batch-btn${isBatchSel ? " active" : ""}" data-batch-aid="${escapeHtml(att.id)}">${escapeHtml(isBatchSel ? t("groups.batchSelectedCard") : t("groups.batchSelectCard"))}</button>
        </div>
      `;

    const commBadge = att.isCommunity
      ? `<span class="comm-badge${att.status === "pending" ? " pending" : att.status === "rejected" ? " rejected" : ""}">${escapeHtml(att.status === "pending" ? t("community.badgePending") : att.status === "rejected" ? t("community.badgeRejected") : t("community.badgeApproved"))}</span>`
      : "";

    return `
      <div class="attraction-card${isBatchSel ? " batch-selected" : ""}" data-aid="${escapeHtml(att.id)}">
        <div class="card-media">
          ${cover ? `<img src="${escapeHtml(cover)}" alt="${escapeHtml(aName)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" />` : `<div class="card-placeholder">🗾</div>`}
          <div class="card-top-badges">
            <span class="cat-badge">${escapeHtml(aCat)}</span>
            <div class="card-action-btns">
              <button class="card-group-btn${inGroups.length ? " active" : ""}" data-group-aid="${escapeHtml(att.id)}" title="${escapeHtml(grpTitle)}">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1">
                  <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
                </svg>
                ${inGroups.length ? `<span>${inGroups.length}</span>` : ""}
              </button>
              <button class="card-fav-btn${isFav ? " active" : ""}" data-fav-aid="${escapeHtml(att.id)}" title="${escapeHtml(isFav ? t("drawer.favRemoveTitle") : t("drawer.favAddTitle"))}">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M12 21s-7-4.5-9.5-9C.8 8.7 2.8 5 6.5 5c2.1 0 3.7 1.1 4.5 2.5C11.8 6.1 13.4 5 15.5 5 19.2 5 21.2 8.7 19.5 12c-2.5 4.5-7.5 9-7.5 9z"></path>
                </svg>
              </button>
            </div>
          </div>
          <span class="card-photo-count">${escapeHtml(t("drawer.photoCount", { n: imgs.length }))}</span>
        </div>
        <div class="card-body">
          <div class="card-loc">${escapeHtml(locLabel)}${commBadge}</div>
          <h4 class="card-title">${escapeHtml(aName)}</h4>
          ${aSub ? `<div class="card-ja">${escapeHtml(aSub)}</div>` : ""}
          <p class="card-tagline">${escapeHtml(aTagline)}</p>
          ${groupFooterHtml}
        </div>
      </div>
    `;
  }

  function bindCardEvents(container) {
    container.querySelectorAll(".attraction-card").forEach((card) => {
      card.addEventListener("click", (evt) => {
        if (evt.ctrlKey || evt.metaKey) {
          evt.preventDefault();
          toggleBatchSpot(card.dataset.aid);
          return;
        }
        openAttractionDetail(card.dataset.aid);
      });
    });
    container.querySelectorAll("[data-batch-aid]").forEach((btn) => {
      btn.addEventListener("click", (evt) => {
        evt.stopPropagation();
        toggleBatchSpot(btn.dataset.batchAid);
      });
    });
    container.querySelectorAll(".card-fav-btn").forEach((btn) => {
      btn.addEventListener("click", (evt) => {
        evt.stopPropagation();
        toggleFavorite(btn.dataset.favAid);
      });
    });
    container.querySelectorAll(".card-group-btn").forEach((btn) => {
      btn.addEventListener("click", (evt) => {
        evt.stopPropagation();
        openGroupPickerModal(btn.dataset.groupAid);
      });
    });
    container.querySelectorAll(".group-jump-btn").forEach((btn) => {
      btn.addEventListener("click", async (evt) => {
        evt.stopPropagation();
        const att = allAttractions().find((a) => a.id === btn.dataset.jumpAid);
        if (att) {
          await selectPrefecture(att.prefCode, att.municipalityCode);
        }
      });
    });
    container.querySelectorAll(".group-remove-btn").forEach((btn) => {
      btn.addEventListener("click", async (evt) => {
        evt.stopPropagation();
        const gid = btn.dataset.removeGid;
        const aid = btn.dataset.removeAid;
        const grp = state.groups.find((g) => g.id === gid);
        if (!grp || !window.FirebaseClient) return;
        const nextIds = grp.attractionIds.filter((id) => id !== aid);
        await window.FirebaseClient.setGroupAttractions(gid, nextIds).catch((err) => {
          console.error(err);
        });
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
    const aName = attrName(att);
    const aSub = attrSubName(att);

    el.detailLocation.textContent = `${pref ? prefName(pref) : ""} › ${attrMuni(att)}`;
    el.detailCategory.textContent = attrCategory(att.category);
    el.detailName.textContent = aName;
    el.detailNameJa.textContent = aSub;
    el.detailNameJa.style.display = aSub ? "" : "none";

    if (imgs.length) {
      el.detailHeroImg.src = imgs[0];
      el.detailHeroImg.alt = aName;
      el.detailHeroImg.style.display = "block";
      el.btnHeroLightbox.classList.remove("hidden");
    } else {
      el.detailHeroImg.style.display = "none";
      el.btnHeroLightbox.classList.add("hidden");
    }

    const paras = String(attrDesc(att) || "").split(/\n+/).filter(Boolean);
    el.detailDescription.innerHTML = paras.map((p) => `<p>${escapeHtml(p)}</p>`).join("");

    const hl = attrHighlights(att);
    if (hl.length) {
      el.detailHighlightsSection.classList.remove("hidden");
      el.detailHighlights.innerHTML = hl.map((h) => `<li>${escapeHtml(h)}</li>`).join("");
    } else {
      el.detailHighlightsSection.classList.add("hidden");
    }

    el.detailAccess.textContent = attrAccess(att) || t("detail.fallbackAccess");
    el.detailSeason.textContent = attrBestSeason(att) || t("detail.fallbackSeason");
    el.detailHours.textContent = attrHours(att) || t("detail.fallbackHours");

    renderDetailGallery(att, imgs);
    updateDetailFavButton(aid);
    updateDetailGroupButton(aid);
    const canDelete = att.isCommunity
      ? Boolean(state.user && (state.user.uid === att.authorUid || (window.FirebaseClient && window.FirebaseClient.isAdmin())))
      : Boolean(att.isCustom);
    el.btnDetailDelete.classList.toggle("hidden", !canDelete);
    if (att.isCommunity && att.authorName) {
      el.detailNameJa.textContent = `${aSub ? aSub + " · " : ""}${t("community.authorBy", { name: att.authorName })}`;
      el.detailNameJa.style.display = "";
    }

    el.detailBackdrop.classList.remove("hidden");
    el.detailScroll.scrollTop = 0;
  }

  function renderDetailGallery(att, imgs) {
    const aName = attrName(att);
    if (!imgs.length) {
      el.detailGalleryCount.textContent = t("detail.galleryEmpty");
      el.detailGallery.innerHTML = `<p style="color:var(--ink-muted);font-size:13px;">${escapeHtml(t("detail.galleryEmptyHint"))}</p>`;
      return;
    }

    const otherCount = Math.max(0, imgs.length - 1);
    el.detailGalleryCount.textContent = t("detail.galleryCount", { total: imgs.length, other: otherCount });

    el.detailGallery.innerHTML = imgs
      .map(
        (src, idx) => `
          <div class="gallery-tile" data-idx="${idx}">
            <img src="${escapeHtml(src)}" alt="${escapeHtml(aName)} ${idx + 1}" loading="lazy" decoding="async" referrerpolicy="no-referrer" />
            <span class="gallery-tile-index">${escapeHtml(idx === 0 ? t("detail.coverLabel") : t("detail.photoLabel", { n: idx + 1 }))}</span>
          </div>
        `
      )
      .join("");

    el.detailGallery.querySelectorAll(".gallery-tile").forEach((tile) => {
      tile.addEventListener("click", () => openLightbox(imgs, aName, Number(tile.dataset.idx)));
    });
  }

  function updateDetailFavButton(aid) {
    const isFav = state.favorites.has(aid);
    el.btnDetailFav.classList.toggle("fav-active", isFav);
    el.btnDetailFav.querySelector("span").textContent = isFav ? t("detail.favAdded") : t("detail.favAdd");
  }

  function updateDetailGroupButton(aid) {
    if (!el.btnDetailGroup) return;
    const inGroups = getGroupsContainingAttraction(aid);
    el.btnDetailGroup.classList.toggle("group-active", inGroups.length > 0);
    const sp = el.btnDetailGroup.querySelector("span");
    if (sp) {
      sp.textContent = inGroups.length > 0
        ? t("groups.inGroupsCount", { n: inGroups.length })
        : t("groups.addToGroup");
    }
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
      .map((u, i) => `<img class="lb-thumb${i === state.lbIndex ? " active" : ""}" src="${escapeHtml(u)}" data-idx="${i}" alt="" referrerpolicy="no-referrer" />`)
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
    if (window.FirebaseClient && !state.user) {
      openAuthModal({ pendingCustomTarget: { prefCode, muniCode, muniName } });
      return;
    }
    const pref = state.prefByCode.get(prefCode);
    state.cfTargetPref = prefCode;
    state.cfTargetMuni = muniCode;
    state.cfTargetMuniName = muniName;
    state.cfPhotos = [];

    el.customLocation.textContent = `${pref ? prefName(pref) : ""} › ${muniName}`;
    el.customForm.reset();
    if (el.cfGpsPaste) el.cfGpsPaste.value = "";
    setCfGpsCoords(null, null);
    renderCfPhotoPreview();
    el.customBackdrop.classList.remove("hidden");
    setTimeout(() => el.cfName.focus(), 50);
  }

  function parseGpsString(raw) {
    const s = String(raw || "").trim();
    if (!s) return null;
    // 1. Google Maps exact pin !3dLAT!4dLON (prioritized over viewport @lat,lon!)
    let m = s.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
    if (m) return { lat: parseFloat(m[1]), lon: parseFloat(m[2]) };
    // 2. Google Maps @LAT,LON or q=LAT,LON or ll=LAT,LON
    m = s.match(/(?:@|[?&](?:q|ll|query)=)(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/);
    if (m) return { lat: parseFloat(m[1]), lon: parseFloat(m[2]) };
    // 3. Plain "LAT, LON" pair
    m = s.match(/(-?\d{1,3}\.\d+)\s*[,，\s]+\s*(-?\d{1,3}\.\d+)/);
    if (m) {
      let a = parseFloat(m[1]), b = parseFloat(m[2]);
      // Auto-swap if user pasted "lon, lat" (Japan: lon 122..154, lat 20..46)
      if (a > 100 && b >= 20 && b <= 46) return { lat: b, lon: a };
      return { lat: a, lon: b };
    }
    return null;
  }

  function setCfGpsCoords(lat, lon, customMsg = "") {
    if (lat == null || lon == null || !Number.isFinite(lat) || !Number.isFinite(lon)) {
      if (el.cfLat) el.cfLat.value = "";
      if (el.cfLon) el.cfLon.value = "";
      if (el.cfGpsStatus) {
        el.cfGpsStatus.className = "cf-gps-status";
        el.cfGpsStatus.textContent = customMsg || t("gps.statusEmpty");
      }
      return;
    }
    if (lat < 20 || lat > 46 || lon < 122 || lon > 154) {
      if (el.cfGpsStatus) {
        el.cfGpsStatus.className = "cf-gps-status err";
        el.cfGpsStatus.textContent = t("gps.statusOutOfJapan");
      }
      return;
    }
    const fLat = Math.round(lat * 1e6) / 1e6;
    const fLon = Math.round(lon * 1e6) / 1e6;
    if (el.cfLat) el.cfLat.value = String(fLat);
    if (el.cfLon) el.cfLon.value = String(fLon);
    if (el.cfGpsStatus) {
      el.cfGpsStatus.className = "cf-gps-status ok";
      el.cfGpsStatus.textContent = customMsg || t("gps.statusSet", { lat: fLat.toFixed(6), lon: fLon.toFixed(6) });
    }
  }

  function enterMapGpsPickMode() {
    state.pickingGpsForCustom = true;
    state.lassoMode = false;
    state.lassoDrawing = false;
    el.customBackdrop.classList.add("hidden");
    if (el.pickGpsBanner) el.pickGpsBanner.classList.remove("hidden");
    canvas.classList.add("crosshair");
    hideTooltip();
  }

  function finishMapGpsPick(lat, lon) {
    state.pickingGpsForCustom = false;
    if (el.pickGpsBanner) el.pickGpsBanner.classList.add("hidden");
    canvas.classList.remove("crosshair");
    setCfGpsCoords(lat, lon);
    el.customBackdrop.classList.remove("hidden");
  }

  function cancelMapGpsPick() {
    if (!state.pickingGpsForCustom) return;
    state.pickingGpsForCustom = false;
    if (el.pickGpsBanner) el.pickGpsBanner.classList.add("hidden");
    canvas.classList.remove("crosshair");
    el.customBackdrop.classList.remove("hidden");
  }

  async function lookupGpsByName() {
    const rawName = (el.cfNameJa && el.cfNameJa.value.trim()) || (el.cfName && el.cfName.value.trim()) || "";
    if (!rawName) {
      if (el.cfName) el.cfName.focus();
      return;
    }
    const pref = state.prefByCode.get(state.cfTargetPref);
    const areaHint = pref ? (pref.nameJa || pref.nameZh || "") : "";
    const queryStr = `${rawName} ${state.cfTargetMuniName || areaHint}`.trim();
    if (el.btnCfGeoSearch) {
      el.btnCfGeoSearch.disabled = true;
      el.btnCfGeoSearch.textContent = t("gps.searching");
    }
    try {
      const tryLookup = async (q) => {
        const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=jp&limit=1&q=${encodeURIComponent(q)}`;
        const resp = await fetch(url, { headers: { Accept: "application/json" } });
        if (!resp.ok) return null;
        const arr = await resp.json();
        if (Array.isArray(arr) && arr.length) {
          const lat = parseFloat(arr[0].lat);
          const lon = parseFloat(arr[0].lon);
          if (Number.isFinite(lat) && Number.isFinite(lon) && lat >= 20 && lat <= 46 && lon >= 122 && lon <= 154) {
            return { lat, lon };
          }
        }
        return null;
      };
      const found = (await tryLookup(queryStr)) || (await tryLookup(rawName));
      if (found) {
        setCfGpsCoords(found.lat, found.lon, t("gps.statusParsed", { lat: found.lat.toFixed(6), lon: found.lon.toFixed(6) }));
      } else if (el.cfGpsStatus) {
        el.cfGpsStatus.className = "cf-gps-status err";
        el.cfGpsStatus.textContent = t("gps.statusNotFound", { q: rawName });
      }
    } catch (_) {
      if (el.cfGpsStatus) {
        el.cfGpsStatus.className = "cf-gps-status err";
        el.cfGpsStatus.textContent = t("gps.statusNotFound", { q: rawName });
      }
    } finally {
      if (el.btnCfGeoSearch) {
        el.btnCfGeoSearch.disabled = false;
        el.btnCfGeoSearch.textContent = t("gps.searchByName");
      }
    }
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

  /* -------------------- Google Auth & Personal Groups -------------------- */
  function makeStationKey(stnIdx) {
    const raw = state.rawRailStations[stnIdx];
    if (!raw) return "";
    return `stn:${raw[0]}@${raw[1]},${raw[2]}`;
  }

  function parseStationKey(key) {
    const s = String(key || "");
    const m = s.match(/^stn:(.+)@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/);
    if (m) {
      return { name: m[1], lon: parseFloat(m[2]), lat: parseFloat(m[3]) };
    }
    return { name: s.replace(/^stn:/, ""), lon: null, lat: null };
  }

  function findStationIndexByKey(key) {
    if (!state.rawRailStations.length || !key) return -1;
    const exact = state.railStationIdxByKey.get(key);
    if (exact !== undefined) return exact;
    const parsed = parseStationKey(key);
    let bestIdx = -1;
    let bestD = Infinity;
    for (let i = 0; i < state.rawRailStations.length; i++) {
      const r = state.rawRailStations[i];
      if (r[0] !== parsed.name) continue;
      if (parsed.lon == null || parsed.lat == null) return i;
      const d = (r[1] - parsed.lon) ** 2 + (r[2] - parsed.lat) ** 2;
      if (d < bestD) { bestD = d; bestIdx = i; }
    }
    return bestIdx;
  }

  function getGroupsContainingStation(stnKey) {
    if (!stnKey) return [];
    return state.groups.filter((g) => Array.isArray(g.stationIds) && g.stationIds.includes(stnKey));
  }

  function formatGroupSummaryCount(g) {
    const a = Array.isArray(g.attractionIds) ? g.attractionIds.length : 0;
    const s = Array.isArray(g.stationIds) ? g.stationIds.length : 0;
    if (a > 0 && s > 0) return t("groups.countMixed", { a, s });
    if (s > 0) return t("groups.countStations", { n: s });
    return t("groups.countSpots", { n: a });
  }

  function rebuildGroupCountCache() {
    const map = new Map();
    for (let i = 0; i < state.groups.length; i++) {
      const ids = state.groups[i].attractionIds || [];
      for (let j = 0; j < ids.length; j++) {
        map.set(ids[j], (map.get(ids[j]) || 0) + 1);
      }
    }
    state.groupCountByAttId = map;
    state.groupsCacheVer++;
    state.groupMapItemsCache = null;
  }

  function getGroupsContainingAttraction(aid) {
    const cnt = state.groupCountByAttId.get(aid) || 0;
    if (!cnt) return [];
    return state.groups.filter((g) => Array.isArray(g.attractionIds) && g.attractionIds.includes(aid));
  }

  function getActiveGroupMapFilter() {
    if (!state.activeGroupMapFilterId) return null;
    return state.groups.find((g) => g.id === state.activeGroupMapFilterId) || null;
  }

  function getGroupPrefCountMap(group) {
    const counts = new Map();
    if (!group || !Array.isArray(group.attractionIds)) return counts;
    const attById = getAttractionByIdMap();
    for (const aid of group.attractionIds) {
      const a = attById.get(aid);
      if (!a) continue;
      counts.set(a.prefCode, (counts.get(a.prefCode) || 0) + 1);
    }
    return counts;
  }

  function updateGroupFilterBanner() {
    // Dedicated Group Mode replaces the old banner over Regions Mode!
    if (el.groupFilterBanner) el.groupFilterBanner.classList.add("hidden");
  }

  function renderGroupModeBar() {
    if (!el.groupModeBar) return;
    if (state.sharedTrip) {
      const st = state.sharedTrip;
      el.groupModeBar.innerHTML = `
        <span class="group-mode-chip shared-chip">${escapeHtml(t("share.sharedModeBarTag", { name: st.name }))}</span>
        <button type="button" class="group-mode-chip active" id="btn-gmb-shared-save-grp">${escapeHtml(t("share.saveToGroupBtn"))}</button>
        <button type="button" class="group-mode-chip" id="btn-gmb-shared-save-fav">${escapeHtml(t("share.saveToFavsBtn"))}</button>
        <button type="button" class="group-mode-chip" id="btn-gmb-shared-exit">${escapeHtml(t("share.exitSharedBtn"))}</button>
      `;
      const bGrp = document.getElementById("btn-gmb-shared-save-grp");
      if (bGrp) bGrp.addEventListener("click", saveSharedTripToMyGroup);
      const bFav = document.getElementById("btn-gmb-shared-save-fav");
      if (bFav) bFav.addEventListener("click", saveSharedTripToFavorites);
      const bExit = document.getElementById("btn-gmb-shared-exit");
      if (bExit) bExit.addEventListener("click", exitSharedTrip);
      return;
    }
    if (!state.user) {
      el.groupModeBar.innerHTML = `
        <button type="button" class="group-mode-chip create-chip" id="btn-gmb-signin">
          <span>🔑</span>
          <span>${escapeHtml(t("auth.signInGoogle"))}</span>
        </button>
      `;
      const btn = document.getElementById("btn-gmb-signin");
      if (btn) btn.addEventListener("click", () => openAuthModal({ openGroupsAfter: true }));
      return;
    }

    const activeId = state.activeGroupMapFilterId;
    const allCount = state.groups.reduce(
      (sum, g) => sum + ((g.attractionIds && g.attractionIds.length) || 0) + ((g.stationIds && g.stationIds.length) || 0),
      0
    );
    const chips = [
      `<button type="button" class="group-mode-chip${!activeId ? " active" : ""}" data-gm-gid="">
        <span>📁</span>
        <span>${escapeHtml(t("groups.allGroupsChip"))}</span>
        <span class="group-mode-cnt">${allCount}</span>
      </button>`,
      ...state.groups.map((g) => {
        const cnt = ((g.attractionIds && g.attractionIds.length) || 0) + ((g.stationIds && g.stationIds.length) || 0);
        const isAct = activeId === g.id;
        return `
          <button type="button" class="group-mode-chip${isAct ? " active" : ""}" data-gm-gid="${escapeHtml(g.id)}">
            <span class="group-mode-dot" style="background:${escapeHtml(g.color || "#c0392b")}"></span>
            <span>${escapeHtml(g.name)}</span>
            <span class="group-mode-cnt">${cnt}</span>
          </button>
        `;
      }),
      `<button type="button" class="group-mode-chip create-chip" id="btn-gmb-create">${escapeHtml(t("groups.newGroupShort"))}</button>`,
    ];
    el.groupModeBar.innerHTML = chips.join("");

    el.groupModeBar.querySelectorAll("[data-gm-gid]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const gid = btn.dataset.gmGid || null;
        state.activeGroupMapFilterId = gid;
        state.selectedGroupId = gid;
        renderGroupModeBar();
        renderGroupsDrawer();
        focusGroupModeCamera(gid);
        scheduleRender();
      });
    });
    const createBtn = document.getElementById("btn-gmb-create");
    if (createBtn) createBtn.addEventListener("click", () => openGroupFormModal(null));
  }

  function focusGroupModeCamera(groupId = state.activeGroupMapFilterId, duration = 360) {
    const targets = state.sharedTrip
      ? [state.sharedTrip]
      : (groupId ? state.groups.filter((g) => g.id === groupId) : state.groups);
    const { spots, stations } = getGroupMapItems(targets);
    // Include coordinates even if one layer is currently toggled OFF so focusing never gets lost
    const pts = [
      ...spots.map((s) => [s.x, s.y]),
      ...stations.map((s) => [s.x, s.y]),
    ];
    if (!pts.length && targets.length) {
      const attById = getAttractionByIdMap();
      for (const g of targets) {
        for (const aid of g.attractionIds || []) {
          const a = attById.get(aid);
          if (a && typeof a.lon === "number" && typeof a.lat === "number") pts.push(project(a.lon, a.lat));
        }
        for (const sk of g.stationIds || []) {
          const p = parseStationKey(sk);
          if (p.lon != null && p.lat != null) pts.push(project(p.lon, p.lat));
        }
      }
    }
    const drawerOpen = !el.drawer.classList.contains("closed");
    if (pts.length >= 2) {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const [px, py] of pts) {
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
      }
      const padX = Math.max(4, (maxX - minX) * 0.14);
      const padY = Math.max(4, (maxY - minY) * 0.14);
      zoomToBbox([minX - padX, minY - padY, maxX + padX, maxY + padY], { drawerOpen, padding: 56, duration });
    } else if (pts.length === 1) {
      const [px, py] = pts[0];
      zoomToBbox([px - 14, py - 14, px + 14, py + 14], { drawerOpen, padding: 56, duration });
    } else {
      resetToJapanCamera(duration);
    }
  }

  async function setGroupMapFilter(groupId) {
    state.activeGroupMapFilterId = groupId || null;
    state.selectedGroupId = groupId || null;
    updateGroupFilterBanner();
    if (state.appMode !== "groups") {
      await setAppMode("groups");
      return;
    }
    renderGroupModeBar();
    renderGroupsDrawer();
    focusGroupModeCamera(state.activeGroupMapFilterId, 360);
    scheduleRender();
  }

  function updateGroupsCount() {
    if (el.groupsCount) {
      el.groupsCount.textContent = String(state.groups.length);
    }
  }

  function updateAuthUI() {
    const user = state.user;
    if (!el.btnAuthSignIn || !el.btnAuthProfile) return;
    if (user) {
      el.btnAuthSignIn.classList.add("hidden");
      el.btnAuthProfile.classList.remove("hidden");
      const initCh = escapeHtml((user.displayName || user.email || "G").slice(0, 1).toUpperCase());
      const fallbackAvatar = "data:image/svg+xml," + encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="20" fill="#24476e"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#fff" font-size="18" font-family="sans-serif">${initCh}</text></svg>`
      );
      const photo = user.photoURL || fallbackAvatar;
      el.authAvatar.src = photo;
      el.authDdAvatar.src = photo;
      const shortName = (user.displayName || user.email || "").split(/\s+/)[0];
      el.authProfileName.textContent = shortName || t("auth.signedInAs");
      el.authDdName.textContent = user.displayName || t("auth.signedInAs");
      el.authDdEmail.textContent = user.email || "";
      const isAdm = Boolean(window.FirebaseClient && window.FirebaseClient.isAdmin());
      if (el.btnAuthAdmin) el.btnAuthAdmin.classList.toggle("hidden", !isAdm);
    } else {
      el.btnAuthSignIn.classList.remove("hidden");
      el.btnAuthProfile.classList.add("hidden");
      if (el.btnAuthAdmin) el.btnAuthAdmin.classList.add("hidden");
      if (el.authDropdown) el.authDropdown.classList.add("hidden");
    }
  }

  function openAuthModal(opts = {}) {
    if (!el.authModalBackdrop) return;
    state.pendingGroupAttractionId = opts.pendingAttractionId || null;
    state.pendingGroupStationKey = opts.pendingStationKey || null;
    state.pendingGroupStationName = opts.pendingStationName || "";
    state.pendingOpenGroupsAfterSignIn = Boolean(opts.openGroupsAfter);
    state.pendingOpenFeedbackAfterSignIn = Boolean(opts.openFeedbackAfter);
    state.pendingSaveSharedTripAfterSignIn = Boolean(opts.saveSharedTripAfter);
    state.pendingBatchPickerAfterSignIn = Boolean(opts.openBatchPickerAfter);
    state.pendingCustomTarget = opts.pendingCustomTarget || null;
    if (el.authErrorMsg) {
      el.authErrorMsg.textContent = "";
      el.authErrorMsg.classList.add("hidden");
    }
    const isWebView = window.FirebaseClient && window.FirebaseClient.isInAppWebView();
    if (el.authWebviewWarning) {
      el.authWebviewWarning.classList.toggle("hidden", !isWebView);
    }
    el.authModalBackdrop.classList.remove("hidden");
  }

  function closeAuthModal() {
    if (!el.authModalBackdrop) return;
    el.authModalBackdrop.classList.add("hidden");
    state.pendingGroupAttractionId = null;
    state.pendingGroupStationKey = null;
    state.pendingGroupStationName = "";
    state.pendingOpenGroupsAfterSignIn = false;
    state.pendingOpenFeedbackAfterSignIn = false;
    state.pendingSaveSharedTripAfterSignIn = false;
    state.pendingBatchPickerAfterSignIn = false;
    state.pendingCustomTarget = null;
  }

  async function handleGoogleSignIn() {
    if (!window.FirebaseClient) return;
    if (el.authErrorMsg) el.authErrorMsg.classList.add("hidden");
    el.btnGoogleContinue.disabled = true;
    el.btnGoogleContinueText.textContent = t("auth.signingIn");
    try {
      await window.FirebaseClient.signInWithGoogle();
      const pendingAid = state.pendingGroupAttractionId;
      const pendingStnKey = state.pendingGroupStationKey;
      const pendingStnName = state.pendingGroupStationName;
      const openGroups = state.pendingOpenGroupsAfterSignIn;
      const openFeedback = state.pendingOpenFeedbackAfterSignIn;
      const saveSharedTrip = state.pendingSaveSharedTripAfterSignIn;
      const openBatchPicker = state.pendingBatchPickerAfterSignIn;
      const pendingCustom = state.pendingCustomTarget;
      closeAuthModal();
      if (saveSharedTrip) {
        saveSharedTripToMyGroup();
      } else if (openBatchPicker) {
        openGroupPickerModalBatch();
      } else if (pendingAid) {
        openGroupPickerModal(pendingAid);
      } else if (pendingStnKey) {
        openGroupPickerModalForStation(pendingStnKey, pendingStnName);
      } else if (pendingCustom) {
        openCustomModal(pendingCustom.prefCode, pendingCustom.muniCode, pendingCustom.muniName);
      } else if (openFeedback) {
        openFeedbackModal();
      } else if (openGroups) {
        renderGroupsDrawer();
      }
    } catch (err) {
      const code = (err && err.code) || "";
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
        // User dismissed popup voluntarily — no scary error banner
      } else {
        let msg = t("auth.errorGeneric", { msg: (err && err.message) || code || "Unknown error" });
        if (code === "auth/popup-blocked") msg = t("auth.popupBlocked");
        else if (code === "auth/unauthorized-domain") {
          msg = t("auth.unauthorizedDomain", { host: window.location.hostname || "localhost" });
        }
        if (el.authErrorMsg) {
          el.authErrorMsg.textContent = msg;
          el.authErrorMsg.classList.remove("hidden");
        }
      }
    } finally {
      el.btnGoogleContinue.disabled = false;
      el.btnGoogleContinueText.textContent = t("auth.continueGoogle");
    }
  }

  /* ==================== Trip Sharing (#share=...), JSON Export/Import & Google Maps KML ==================== */
  let shareToastTimer = 0;
  function showShareToast(msg, durationMs = 3600) {
    if (!el.shareToast) return;
    el.shareToast.textContent = msg;
    el.shareToast.classList.remove("hidden");
    clearTimeout(shareToastTimer);
    shareToastTimer = setTimeout(() => {
      if (el.shareToast) el.shareToast.classList.add("hidden");
    }, durationMs);
  }

  function bytesToBase64Url(bytes) {
    let bin = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }

  function base64UrlToBytes(b64u) {
    const pad = "=".repeat((4 - (b64u.length % 4)) % 4);
    const b64 = b64u.replace(/-/g, "+").replace(/_/g, "/") + pad;
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function encodeSharePayload(obj) {
    const rawBytes = new TextEncoder().encode(JSON.stringify(obj));
    if (typeof CompressionStream === "function") {
      try {
        const cs = new CompressionStream("deflate-raw");
        const writer = cs.writable.getWriter();
        writer.write(rawBytes);
        writer.close();
        const buf = await new Response(cs.readable).arrayBuffer();
        return "z." + bytesToBase64Url(new Uint8Array(buf));
      } catch (_) {}
    }
    return "u." + bytesToBase64Url(rawBytes);
  }

  async function decodeSharePayload(token) {
    const s = String(token || "").trim();
    if (!s) return null;
    if (s.startsWith("z.") && typeof DecompressionStream === "function") {
      const bytes = base64UrlToBytes(s.slice(2));
      const ds = new DecompressionStream("deflate-raw");
      const writer = ds.writable.getWriter();
      writer.write(bytes);
      writer.close();
      const text = await new Response(ds.readable).text();
      return JSON.parse(text);
    }
    if (s.startsWith("u.")) {
      const bytes = base64UrlToBytes(s.slice(2));
      return JSON.parse(new TextDecoder().decode(bytes));
    }
    return null;
  }

  function sanitizeSharedCustomSpot(raw, { keepImages = false } = {}) {
    if (!raw || typeof raw !== "object") return null;
    const name = String(raw.name || "").trim().slice(0, 80);
    if (!name) return null;
    const id = String(raw.id || `imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`).slice(0, 80);
    const lat = typeof raw.lat === "number" ? raw.lat : Number(raw.lat);
    const lon = typeof raw.lon === "number" ? raw.lon : Number(raw.lon);
    const validGps =
      raw.lat != null && raw.lon != null &&
      Number.isFinite(lat) && Number.isFinite(lon) &&
      lat >= 20 && lat <= 46 && lon >= 122 && lon <= 154;
    const cleanImgs = keepImages && Array.isArray(raw.images)
      ? raw.images.filter((u) => typeof u === "string" && (u.startsWith("data:image/jpeg;base64,") || u.startsWith("https://")) && u.length <= 160000).slice(0, 3)
      : [];
    return {
      id,
      prefCode: String(raw.prefCode || "13").slice(0, 2),
      municipalityCode: String(raw.municipalityCode || "").slice(0, 10),
      municipalityName: String(raw.municipalityName || "").trim().slice(0, 80),
      name,
      nameJa: String(raw.nameJa || name).trim().slice(0, 80),
      category: String(raw.category || "私房景點").trim().slice(0, 40),
      tagline: String(raw.tagline || "").trim().slice(0, 160),
      description: String(raw.description || "").trim().slice(0, 1200),
      highlights: [],
      access: String(raw.access || "").trim().slice(0, 200),
      bestSeason: String(raw.bestSeason || "四季皆宜").trim().slice(0, 80),
      hours: String(raw.hours || "").trim().slice(0, 120),
      images: cleanImgs,
      ...(validGps ? { lat: Math.round(lat * 1e6) / 1e6, lon: Math.round(lon * 1e6) / 1e6 } : {}),
      isCustom: true,
    };
  }

  function collectCustomSpotsForIds(attractionIds, { includeAllCustom = false, keepImages = false } = {}) {
    const baseSet = new Set(state.baseAttractions.map((a) => a.id));
    const attById = getAttractionByIdMap();
    const out = [];
    const seen = new Set();
    const pushIfCustom = (a) => {
      if (!a || !a.id || baseSet.has(a.id) || seen.has(a.id)) return;
      const clean = sanitizeSharedCustomSpot(a, { keepImages });
      if (clean) {
        seen.add(clean.id);
        out.push(clean);
      }
    };
    for (const id of attractionIds || []) {
      pushIfCustom(attById.get(id));
    }
    if (includeAllCustom) {
      state.customAttractions.forEach(pushIfCustom);
      state.myCommunityAtts.forEach(pushIfCustom);
    }
    return out;
  }

  async function shareTripAsLink({ title, note = "", color = "#c84b31", attractionIds = [], stationIds = [] }) {
    const cleanIds = Array.from(new Set((attractionIds || []).map(String))).slice(0, 150);
    const cleanStns = Array.from(new Set((stationIds || []).map(String))).slice(0, 150);
    const cust = collectCustomSpotsForIds(cleanIds, { includeAllCustom: false, keepImages: false }).slice(0, 30);
    // Also include user's own personal spots if sharing Favorites and none were favorited yet
    if (!cleanIds.length && !cleanStns.length && !cust.length) {
      showShareToast(t("share.emptyToShare"));
      return;
    }
    const author = state.user ? (state.user.displayName || "").split(/\s+/)[0].slice(0, 32) : "";
    const payload = {
      v: 1,
      t: String(title || t("share.sharedDefaultTitle")).slice(0, 60),
      n: String(note || "").slice(0, 180),
      a: author,
      c: /^#[0-9a-fA-F]{6}$/.test(String(color || "")) ? color : "#c84b31",
      ids: cleanIds,
      stns: cleanStns,
      ...(cust.length ? { cust } : {}),
    };
    const token = await encodeSharePayload(payload);
    const baseUrl = `${window.location.origin}${window.location.pathname}`;
    const url = `${baseUrl}#share=${token}`;
    let copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
        copied = true;
      }
    } catch (_) {}
    if (copied) {
      showShareToast(t("share.linkCopied"), 4200);
    } else {
      window.prompt(t("share.linkCopyPrompt"), url);
    }
  }

  function downloadTextFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 200);
  }

  function exportTripAsJson({ title, note = "", color = "#c84b31", attractionIds = [], stationIds = [], includeAllGroups = false, includeAllCustom = false }) {
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const author = state.user ? (state.user.displayName || "").slice(0, 60) : "";
    if (includeAllGroups) {
      const allAttIds = new Set(Array.from(state.favorites));
      const allStnIds = new Set();
      state.groups.forEach((g) => {
        (g.attractionIds || []).forEach((id) => allAttIds.add(id));
        (g.stationIds || []).forEach((sk) => allStnIds.add(sk));
      });
      const customSpots = collectCustomSpotsForIds(Array.from(allAttIds), { includeAllCustom: true, keepImages: true });
      const data = {
        version: 1,
        app: "JapanMap",
        exportedAt: new Date().toISOString(),
        author,
        title: title || "日本旅圖個人備份",
        favorites: Array.from(state.favorites),
        groups: state.groups.map((g) => ({
          name: g.name,
          note: g.note || "",
          color: g.color || "#c84b31",
          attractionIds: g.attractionIds || [],
          stationIds: g.stationIds || [],
        })),
        customAttractions: customSpots,
      };
      downloadTextFile(`japanmap-backup-${today}.json`, JSON.stringify(data, null, 2), "application/json;charset=utf-8");
      showShareToast(t("share.exportedJson", { spots: allAttIds.size, stns: allStnIds.size }));
      return;
    }

    const cleanIds = Array.from(new Set((attractionIds || []).map(String)));
    const cleanStns = Array.from(new Set((stationIds || []).map(String)));
    const customSpots = collectCustomSpotsForIds(cleanIds, { includeAllCustom, keepImages: true });
    // Ensure custom spots are also included in attractionIds if exporting personal spots
    if (includeAllCustom) {
      customSpots.forEach((c) => {
        if (!cleanIds.includes(c.id)) cleanIds.push(c.id);
      });
    }
    const data = {
      version: 1,
      app: "JapanMap",
      exportedAt: new Date().toISOString(),
      author,
      title: title || t("share.sharedDefaultTitle"),
      note: note || "",
      color: color || "#c84b31",
      attractionIds: cleanIds,
      stationIds: cleanStns,
      customAttractions: customSpots,
    };
    const safeTitle = String(data.title || "trip").replace(/[\\/:*?"<>|\s]+/g, "_").slice(0, 32);
    downloadTextFile(`japanmap-${safeTitle}-${today}.json`, JSON.stringify(data, null, 2), "application/json;charset=utf-8");
    showShareToast(t("share.exportedJson", { spots: cleanIds.length, stns: cleanStns.length }));
  }

  function escapeXml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  function exportTripAsKml({ title, note = "", attractionIds = [], stationIds = [] }) {
    const attById = getAttractionByIdMap();
    const placemarks = [];
    for (const id of attractionIds || []) {
      const a = attById.get(id);
      if (!a || typeof a.lon !== "number" || typeof a.lat !== "number") continue;
      const desc = [attrMuni(a), attrCategory(a.category), attrTagline(a), a.access || ""].filter(Boolean).join(" · ");
      placemarks.push(
        `    <Placemark>\n` +
        `      <name>${escapeXml(attrName(a))}</name>\n` +
        `      <description>${escapeXml(desc)}</description>\n` +
        `      <Point><coordinates>${a.lon},${a.lat},0</coordinates></Point>\n` +
        `    </Placemark>`
      );
    }
    for (const sk of stationIds || []) {
      const p = parseStationKey(sk);
      if (p.lon == null || p.lat == null) continue;
      placemarks.push(
        `    <Placemark>\n` +
        `      <name>${escapeXml(`🚉 ${p.name}`)}</name>\n` +
        `      <description>Japan Railway Station</description>\n` +
        `      <Point><coordinates>${p.lon},${p.lat},0</coordinates></Point>\n` +
        `    </Placemark>`
      );
    }
    if (!placemarks.length) {
      showShareToast(t("share.emptyToShare"));
      return;
    }
    const docName = title || t("share.sharedDefaultTitle");
    const kml =
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<kml xmlns="http://www.opengis.net/kml/2.2">\n` +
      `  <Document>\n` +
      `    <name>${escapeXml(docName)}</name>\n` +
      `    <description>${escapeXml(note || "Exported from Japan Travel Atlas")}</description>\n` +
      `${placemarks.join("\n")}\n` +
      `  </Document>\n` +
      `</kml>\n`;
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const safeTitle = String(docName).replace(/[\\/:*?"<>|\s]+/g, "_").slice(0, 32);
    downloadTextFile(`japanmap-${safeTitle}-${today}.kml`, kml, "application/vnd.google-earth.kml+xml;charset=utf-8");
    showShareToast(t("share.exportedKml"));
  }

  async function openSharedTrip(tripObj) {
    if (!tripObj) return;
    state.sharedTrip = {
      id: "__shared__",
      name: String(tripObj.name || t("share.sharedDefaultTitle")).slice(0, 60),
      note: String(tripObj.note || "").slice(0, 200),
      author: String(tripObj.author || "").slice(0, 40),
      color: /^#[0-9a-fA-F]{6}$/.test(String(tripObj.color || "")) ? tripObj.color : "#c84b31",
      attractionIds: Array.from(new Set((tripObj.attractionIds || []).map(String))).slice(0, 250),
      stationIds: Array.from(new Set((tripObj.stationIds || []).map(String))).slice(0, 250),
      customSpots: Array.isArray(tripObj.customSpots) ? tripObj.customSpots : [],
    };
    invalidateAttractionCache();
    state.groupsCacheVer++;
    state.groupMapItemsCache = null;

    if (state.appMode !== "groups") {
      await setAppMode("groups");
    } else {
      renderGroupModeBar();
      renderGroupsDrawer();
      focusGroupModeCamera(null, 360);
      scheduleRender();
    }
  }

  function exitSharedTrip() {
    state.sharedTrip = null;
    invalidateAttractionCache();
    state.groupsCacheVer++;
    state.groupMapItemsCache = null;
    if (window.location.hash && window.location.hash.startsWith("#share=")) {
      try {
        history.replaceState(null, "", window.location.pathname + window.location.search);
      } catch (_) {
        window.location.hash = "";
      }
    }
    if (state.appMode === "groups") {
      renderGroupModeBar();
      renderGroupsDrawer();
      focusGroupModeCamera(state.activeGroupMapFilterId, 320);
      scheduleRender();
    }
  }

  function mergeCustomSpotsLocally(spots) {
    if (!Array.isArray(spots) || !spots.length) return 0;
    const existingIds = new Set(state.customAttractions.map((a) => a.id));
    let added = 0;
    for (const s of spots) {
      const clean = sanitizeSharedCustomSpot(s, { keepImages: true });
      if (!clean || existingIds.has(clean.id)) continue;
      state.customAttractions.push(clean);
      existingIds.add(clean.id);
      added++;
    }
    if (added > 0) {
      invalidateAttractionCache();
      if (typeof saveWebStore === "function") saveWebStore();
    }
    return added;
  }

  async function saveSharedTripToMyGroup() {
    if (!state.sharedTrip) return;
    if (!state.user || !window.FirebaseClient) {
      openAuthModal({ saveSharedTripAfter: true });
      return;
    }
    const st = state.sharedTrip;
    try {
      mergeCustomSpotsLocally(st.customSpots);
      const newGid = await window.FirebaseClient.createGroup({
        name: st.name.slice(0, 50),
        note: st.note || (st.author ? t("share.sharedBy", { author: st.author }) : ""),
        color: st.color,
        attractionIds: st.attractionIds,
        stationIds: st.stationIds,
      });
      const savedName = st.name;
      state.sharedTrip = null;
      invalidateAttractionCache();
      state.groupsCacheVer++;
      state.groupMapItemsCache = null;
      if (window.location.hash && window.location.hash.startsWith("#share=")) {
        try { history.replaceState(null, "", window.location.pathname + window.location.search); } catch (_) {}
      }
      state.selectedGroupId = newGid;
      state.activeGroupMapFilterId = newGid;
      showShareToast(t("share.savedToGroupToast", { name: savedName }), 4000);
      renderGroupModeBar();
      renderGroupsDrawer();
      scheduleRender();
    } catch (err) {
      console.error("Failed to save shared trip:", err);
      alert(err.message || "Save failed");
    }
  }

  function saveSharedTripToFavorites() {
    if (!state.sharedTrip) return;
    const st = state.sharedTrip;
    mergeCustomSpotsLocally(st.customSpots);
    let added = 0;
    for (const id of st.attractionIds || []) {
      if (!state.favorites.has(id)) {
        state.favorites.add(id);
        added++;
      }
    }
    syncFavorites();
    showShareToast(t("share.savedToFavsToast", { n: added || st.attractionIds.length }));
  }

  function triggerTripJsonImport() {
    if (!el.tripImportInput) return;
    el.tripImportInput.value = "";
    el.tripImportInput.click();
  }

  async function handleTripJsonFile(file) {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== "object") throw new Error("invalid");

      const cleanCust = Array.isArray(parsed.customAttractions)
        ? parsed.customAttractions.map((s) => sanitizeSharedCustomSpot(s, { keepImages: true })).filter(Boolean).slice(0, 100)
        : [];

      // Case 1: Single shared trip export (has attractionIds or stationIds)
      if (Array.isArray(parsed.attractionIds) || Array.isArray(parsed.stationIds)) {
        const ids = Array.from(new Set((parsed.attractionIds || []).map(String)));
        cleanCust.forEach((c) => { if (!ids.includes(c.id)) ids.push(c.id); });
        const stns = Array.from(new Set((parsed.stationIds || []).map(String)));
        if (!ids.length && !stns.length) throw new Error("empty");
        await openSharedTrip({
          name: parsed.title || t("share.sharedDefaultTitle"),
          note: parsed.note || "",
          author: parsed.author || "",
          color: parsed.color || "#c84b31",
          attractionIds: ids,
          stationIds: stns,
          customSpots: cleanCust,
        });
        showShareToast(t("share.importedPreviewToast", { name: state.sharedTrip.name, spots: ids.length, stns: stns.length }), 4500);
        return;
      }

      // Case 2: Full backup export (has groups or favorites)
      if (Array.isArray(parsed.groups) || Array.isArray(parsed.favorites)) {
        const allIds = new Set((parsed.favorites || []).map(String));
        const allStns = new Set();
        (parsed.groups || []).forEach((g) => {
          (g.attractionIds || []).forEach((id) => allIds.add(String(id)));
          (g.stationIds || []).forEach((sk) => allStns.add(String(sk)));
        });
        cleanCust.forEach((c) => allIds.add(c.id));
        if (!allIds.size && !allStns.size) throw new Error("empty");
        await openSharedTrip({
          name: parsed.title || (parsed.groups && parsed.groups[0] && parsed.groups[0].name) || t("share.sharedDefaultTitle"),
          note: parsed.author ? t("share.sharedBy", { author: parsed.author }) : "",
          author: parsed.author || "",
          color: (parsed.groups && parsed.groups[0] && parsed.groups[0].color) || "#c84b31",
          attractionIds: Array.from(allIds),
          stationIds: Array.from(allStns),
          customSpots: cleanCust,
        });
        showShareToast(t("share.importedPreviewToast", { name: state.sharedTrip.name, spots: allIds.size, stns: allStns.size }), 4500);
        return;
      }

      throw new Error("invalid");
    } catch (_) {
      showShareToast(t("share.importInvalid"), 4000);
    }
  }

  async function checkSharedTripFromHash() {
    const hash = window.location.hash || "";
    if (!hash.startsWith("#share=")) return;
    const token = hash.slice(7).trim();
    if (!token) return;
    try {
      const data = await decodeSharePayload(token);
      if (!data || typeof data !== "object") throw new Error("bad");
      const cleanCust = Array.isArray(data.cust)
        ? data.cust.map((s) => sanitizeSharedCustomSpot(s, { keepImages: false })).filter(Boolean).slice(0, 40)
        : [];
      const ids = Array.from(new Set((data.ids || []).map(String)));
      cleanCust.forEach((c) => { if (!ids.includes(c.id)) ids.push(c.id); });
      const stns = Array.from(new Set((data.stns || []).map(String)));
      if (!ids.length && !stns.length) throw new Error("empty");
      await openSharedTrip({
        name: data.t || t("share.sharedDefaultTitle"),
        note: data.n || "",
        author: data.a || "",
        color: data.c || "#c84b31",
        attractionIds: ids,
        stationIds: stns,
        customSpots: cleanCust,
      });
    } catch (err) {
      console.warn("Failed to decode shared trip link:", err);
      showShareToast(t("share.sharedLinkInvalid"), 4000);
    }
  }

  function renderGroupsDrawer() {
    state.mode = "groups";
    el.app.classList.add("in-subview");
    el.btnFavorites.classList.remove("active");
    if (el.btnGroups) el.btnGroups.classList.add("active");
    el.districtStrip.classList.add("hidden");
    openDrawer();
    updateBreadcrumb();

    // Shared Trip Preview View (Works for BOTH signed-in users AND guests with zero login wall!)
    if (state.sharedTrip) {
      const st = state.sharedTrip;
      const attById = getAttractionByIdMap();
      const items = (st.attractionIds || []).map((id) => attById.get(id)).filter(Boolean);
      const stnKeys = Array.isArray(st.stationIds) ? st.stationIds : [];
      el.drawerKicker.textContent = t("share.sharedKicker");
      el.drawerTitle.textContent = `🎁 ${st.name}`;
      el.drawerSubtitle.textContent = st.note || `${t("share.sharedBy", { author: st.author || t("share.sharedDefaultAuthor") })} · ${formatGroupSummaryCount(st)}`;

      const stnSectionHtml = stnKeys.length
        ? `
          <div class="drawer-section-bar">
            <h3>${escapeHtml(t("groups.sectionStations", { n: stnKeys.length }))}</h3>
          </div>
          ${stnKeys.map((sk) => {
            const parsed = parseStationKey(sk);
            const sIdx = state.railLoaded ? findStationIndexByKey(sk) : -1;
            const sObj = sIdx >= 0 ? state.railCompiledStations[sIdx] : null;
            const linesPreview = sObj
              ? sObj.lines.slice(0, 3).map((lid) => state.railCompiledById.get(lid)?.name).filter(Boolean).join(" · ")
              : "";
            return `
              <div class="group-stn-card">
                <div class="group-stn-top">
                  <div>
                    <div class="group-stn-name">🚉 ${escapeHtml(parsed.name)}</div>
                    ${linesPreview ? `<div class="group-stn-sub">${escapeHtml(linesPreview)}${sObj && sObj.lines.length > 3 ? ` +${sObj.lines.length - 3}` : ""}</div>` : ""}
                  </div>
                </div>
                <div class="group-stn-actions">
                  <button type="button" class="group-jump-btn" data-jump-stn="${escapeHtml(sk)}">🚅 ${escapeHtml(t("groups.jumpToRailMap"))}</button>
                </div>
              </div>
            `;
          }).join("")}
        `
        : "";

      const spotSectionHtml = items.length
        ? `
          <div class="drawer-section-bar">
            <h3>${escapeHtml(t("groups.sectionSpots", { n: items.length }))}</h3>
          </div>
          ${items.map((a) => buildCardHtml(a, true)).join("")}
        `
        : "";

      el.drawerBody.innerHTML = `
        <div class="shared-trip-hero">
          <div class="shared-trip-meta">
            <strong>${escapeHtml(t("share.sharedBy", { author: st.author || t("share.sharedDefaultAuthor") }))}</strong>
            · ${escapeHtml(formatGroupSummaryCount(st))}
            ${st.customSpots.length ? ` · ${escapeHtml(t("share.customSpotCount", { n: st.customSpots.length }))}` : ""}
          </div>
          <div class="share-action-row" style="margin-bottom:0">
            <button type="button" class="share-btn accent" id="btn-shared-save-grp">${escapeHtml(t("share.saveToGroupBtn"))}</button>
            <button type="button" class="share-btn primary" id="btn-shared-save-fav">${escapeHtml(t("share.saveToFavsBtn"))}</button>
            <button type="button" class="share-btn" id="btn-shared-export-kml">${escapeHtml(t("share.exportKmlBtn"))}</button>
            <button type="button" class="share-btn" id="btn-shared-exit">${escapeHtml(t("share.exitSharedBtn"))}</button>
          </div>
        </div>
        ${stnSectionHtml}${spotSectionHtml}
      `;

      document.getElementById("btn-shared-save-grp").addEventListener("click", saveSharedTripToMyGroup);
      document.getElementById("btn-shared-save-fav").addEventListener("click", saveSharedTripToFavorites);
      document.getElementById("btn-shared-export-kml").addEventListener("click", () =>
        exportTripAsKml({ title: st.name, note: st.note, attractionIds: st.attractionIds, stationIds: st.stationIds })
      );
      document.getElementById("btn-shared-exit").addEventListener("click", exitSharedTrip);
      el.drawerBody.querySelectorAll("[data-jump-stn]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const sk = btn.dataset.jumpStn;
          await setAppMode("railway");
          const sIdx = findStationIndexByKey(sk);
          if (sIdx >= 0) selectRailStation(sIdx, { pan: true });
        });
      });
      bindCardEvents(el.drawerBody);
      return;
    }

    if (!state.user) {
      el.drawerKicker.textContent = "GOOGLE ACCOUNT";
      el.drawerTitle.textContent = t("groups.drawerTitle");
      el.drawerSubtitle.textContent = t("groups.drawerSubtitle");
      el.drawerBody.innerHTML = `
        <div class="share-action-row">
          <button type="button" class="share-btn" id="btn-groups-guest-import">${escapeHtml(t("share.importJsonBtn"))}</button>
        </div>
        <div class="guide-card">
          <div class="guide-icon">🗂️</div>
          <h4>${escapeHtml(t("groups.loginRequiredTitle"))}</h4>
          <p>${escapeHtml(t("groups.loginRequiredSub"))}</p>
          <button type="button" class="google-cta-btn" id="btn-groups-signin-cta">
            <svg class="google-g-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.44c-.28 1.48-1.12 2.74-2.38 3.58v2.98h3.85c2.25-2.07 3.58-5.13 3.58-8.8z"/>
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.85-2.98c-1.07.72-2.44 1.15-4.08 1.15-3.14 0-5.8-2.12-6.75-4.97H1.27v3.08C3.24 21.3 7.31 24 12 24z"/>
              <path fill="#FBBC05" d="M5.25 14.29A7.22 7.22 0 0 1 4.87 12c0-.8.14-1.57.38-2.29V6.63H1.27A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.27 5.37l3.98-3.08z"/>
              <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0 7.31 0 3.24 2.7 1.27 6.63l3.98 3.08c.95-2.85 3.61-4.96 6.75-4.96z"/>
            </svg>
            <span>${escapeHtml(t("auth.continueGoogle"))}</span>
          </button>
        </div>
      `;
      const impGuest = document.getElementById("btn-groups-guest-import");
      if (impGuest) impGuest.addEventListener("click", triggerTripJsonImport);
      const cta = document.getElementById("btn-groups-signin-cta");
      if (cta) cta.addEventListener("click", () => openAuthModal({ openGroupsAfter: true }));
      return;
    }

    const attById = getAttractionByIdMap();
    const selectedGroup = state.selectedGroupId
      ? state.groups.find((g) => g.id === state.selectedGroupId)
      : null;

    if (selectedGroup) {
      const items = (selectedGroup.attractionIds || []).map((id) => attById.get(id)).filter(Boolean);
      const stnKeys = Array.isArray(selectedGroup.stationIds) ? selectedGroup.stationIds : [];
      const isFiltering = state.activeGroupMapFilterId === selectedGroup.id;
      el.drawerKicker.textContent = t("groups.drawerTitle");
      el.drawerTitle.textContent = selectedGroup.name;
      el.drawerSubtitle.textContent = selectedGroup.note || formatGroupSummaryCount(selectedGroup);

      const stnSectionHtml = stnKeys.length
        ? `
          <div class="drawer-section-bar">
            <h3>${escapeHtml(t("groups.sectionStations", { n: stnKeys.length }))}</h3>
          </div>
          ${stnKeys.map((sk) => {
            const parsed = parseStationKey(sk);
            const sIdx = state.railLoaded ? findStationIndexByKey(sk) : -1;
            const sObj = sIdx >= 0 ? state.railCompiledStations[sIdx] : null;
            const linesPreview = sObj
              ? sObj.lines.slice(0, 3).map((lid) => state.railCompiledById.get(lid)?.name).filter(Boolean).join(" · ")
              : "";
            return `
              <div class="group-stn-card">
                <div class="group-stn-top">
                  <div>
                    <div class="group-stn-name">🚉 ${escapeHtml(parsed.name)}</div>
                    ${linesPreview ? `<div class="group-stn-sub">${escapeHtml(linesPreview)}${sObj && sObj.lines.length > 3 ? ` +${sObj.lines.length - 3}` : ""}</div>` : ""}
                  </div>
                </div>
                <div class="group-stn-actions">
                  <button type="button" class="group-jump-btn" data-jump-stn="${escapeHtml(sk)}">🚅 ${escapeHtml(t("groups.jumpToRailMap"))}</button>
                  <button type="button" class="group-remove-btn" data-remove-stn-gid="${escapeHtml(selectedGroup.id)}" data-remove-stn-key="${escapeHtml(sk)}">${escapeHtml(t("groups.removeFromGroup"))}</button>
                </div>
              </div>
            `;
          }).join("")}
        `
        : "";

      const spotSectionHtml = items.length
        ? `
          <div class="drawer-section-bar">
            <h3>${escapeHtml(t("groups.sectionSpots", { n: items.length }))}</h3>
          </div>
          ${items.map((a) => buildCardHtml(a, true, selectedGroup.id)).join("")}
        `
        : "";

      const contentHtml = (items.length || stnKeys.length)
        ? `${stnSectionHtml}${spotSectionHtml}`
        : `
          <div class="guide-card">
            <div class="guide-icon">✨</div>
            <h4>${escapeHtml(t("groups.emptyItems"))}</h4>
            <p>${escapeHtml(t("groups.emptyItemsSub"))}</p>
          </div>
        `;

      el.drawerBody.innerHTML = `
        <div class="group-detail-bar">
          <button type="button" class="small-action-btn" id="btn-group-back">← ${escapeHtml(t("groups.backToList"))}</button>
          <div class="group-detail-actions">
            ${(items.length || stnKeys.length) ? `
              <button type="button" class="group-icon-btn" id="btn-group-map-filter">
                ${escapeHtml(isFiltering ? t("groups.clearMapFilter") : t("groups.showOnMap"))}
              </button>
            ` : ""}
            <button type="button" class="group-icon-btn" id="btn-group-edit-cur">${escapeHtml(t("groups.rename"))}</button>
          </div>
        </div>
        ${(items.length || stnKeys.length) ? `
          <div class="share-action-row">
            <button type="button" class="share-btn primary" id="btn-group-share-link">${escapeHtml(t("share.copyLinkBtn"))}</button>
            <button type="button" class="share-btn" id="btn-group-export-json">${escapeHtml(t("share.exportJsonBtn"))}</button>
            <button type="button" class="share-btn" id="btn-group-export-kml">${escapeHtml(t("share.exportKmlBtn"))}</button>
          </div>
        ` : ""}
        ${contentHtml}
      `;

      const grpShareBtn = document.getElementById("btn-group-share-link");
      if (grpShareBtn) {
        grpShareBtn.addEventListener("click", () =>
          shareTripAsLink({
            title: selectedGroup.name,
            note: selectedGroup.note || "",
            color: selectedGroup.color || "#c84b31",
            attractionIds: selectedGroup.attractionIds || [],
            stationIds: stnKeys,
          })
        );
      }
      const grpJsonBtn = document.getElementById("btn-group-export-json");
      if (grpJsonBtn) {
        grpJsonBtn.addEventListener("click", () =>
          exportTripAsJson({
            title: selectedGroup.name,
            note: selectedGroup.note || "",
            color: selectedGroup.color || "#c84b31",
            attractionIds: selectedGroup.attractionIds || [],
            stationIds: stnKeys,
          })
        );
      }
      const grpKmlBtn = document.getElementById("btn-group-export-kml");
      if (grpKmlBtn) {
        grpKmlBtn.addEventListener("click", () =>
          exportTripAsKml({
            title: selectedGroup.name,
            note: selectedGroup.note || "",
            attractionIds: selectedGroup.attractionIds || [],
            stationIds: stnKeys,
          })
        );
      }

      document.getElementById("btn-group-back").addEventListener("click", () => {
        state.selectedGroupId = null;
        if (state.appMode === "groups") {
          state.activeGroupMapFilterId = null;
          renderGroupModeBar();
          focusGroupModeCamera(null, 320);
        }
        renderGroupsDrawer();
        scheduleRender();
      });
      const mapFilterBtn = document.getElementById("btn-group-map-filter");
      if (mapFilterBtn) {
        mapFilterBtn.addEventListener("click", () => {
          if (state.appMode === "groups" && isFiltering) {
            focusGroupModeCamera(selectedGroup.id, 320);
          } else {
            setGroupMapFilter(selectedGroup.id);
          }
        });
      }
      document.getElementById("btn-group-edit-cur").addEventListener("click", () => {
        openGroupFormModal(selectedGroup);
      });
      el.drawerBody.querySelectorAll("[data-jump-stn]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const sk = btn.dataset.jumpStn;
          await setAppMode("railway");
          const sIdx = findStationIndexByKey(sk);
          if (sIdx >= 0) {
            selectRailStation(sIdx, { pan: true });
          }
        });
      });
      el.drawerBody.querySelectorAll("[data-remove-stn-key]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const gid = btn.dataset.removeStnGid;
          const sk = btn.dataset.removeStnKey;
          const grp = state.groups.find((g) => g.id === gid);
          if (!grp || !window.FirebaseClient) return;
          const nextStns = (grp.stationIds || []).filter((k) => k !== sk);
          await window.FirebaseClient.setGroupStations(gid, nextStns).catch((err) => console.error(err));
        });
      });
      bindCardEvents(el.drawerBody);
      return;
    }

    // Groups List View
    el.drawerKicker.textContent = t("auth.synced");
    el.drawerTitle.textContent = t("groups.drawerTitle");
    el.drawerSubtitle.textContent = t("groups.drawerSubtitle");

    if (!state.groups.length) {
      el.drawerBody.innerHTML = `
        <div class="share-action-row">
          <button type="button" class="share-btn" id="btn-groups-empty-import">${escapeHtml(t("share.importJsonBtn"))}</button>
        </div>
        <div class="guide-card">
          <div class="guide-icon">🗺️</div>
          <h4>${escapeHtml(t("groups.emptyGroups"))}</h4>
          <p>${escapeHtml(t("groups.emptyGroupsSub"))}</p>
          <button type="button" class="primary-btn" id="btn-groups-create-empty">${escapeHtml(t("groups.createBtn"))}</button>
        </div>
      `;
      document.getElementById("btn-groups-create-empty").addEventListener("click", () => openGroupFormModal(null));
      const impEmpty = document.getElementById("btn-groups-empty-import");
      if (impEmpty) impEmpty.addEventListener("click", triggerTripJsonImport);
      return;
    }

    const listHtml = state.groups
      .map((g) => {
        const thumbs = g.attractionIds
          .map((id) => attById.get(id))
          .filter(Boolean)
          .slice(0, 4)
          .map((a) => getAttractionImages(a)[0])
          .filter(Boolean);
        return `
          <div class="group-card" data-gid="${escapeHtml(g.id)}">
            <div class="group-card-accent" style="background:${escapeHtml(g.color || "#c0392b")}"></div>
            <div class="group-card-top">
              <div class="group-card-title-row">
                <span class="group-dot" style="background:${escapeHtml(g.color || "#c0392b")}"></span>
                <div class="group-card-title">${escapeHtml(g.name)}</div>
              </div>
              <div class="group-card-actions">
                <button type="button" class="group-icon-btn" data-edit-gid="${escapeHtml(g.id)}">${escapeHtml(t("groups.rename"))}</button>
                <button type="button" class="group-icon-btn danger" data-del-gid="${escapeHtml(g.id)}">✕</button>
              </div>
            </div>
            ${g.note ? `<div class="group-card-note">${escapeHtml(g.note)}</div>` : ""}
            <div class="group-card-meta">
              <span class="group-count-pill">${escapeHtml(formatGroupSummaryCount(g))}</span>
              <div class="group-thumbs">
                ${thumbs.map((src) => `<img src="${escapeHtml(src)}" alt="" loading="lazy" />`).join("")}
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    el.drawerBody.innerHTML = `
      <div class="group-drawer-cta">
        <button type="button" class="primary-btn" id="btn-groups-create" style="width:100%">${escapeHtml(t("groups.createBtn"))}</button>
      </div>
      <div class="share-action-row">
        <button type="button" class="share-btn" id="btn-groups-export-all">${escapeHtml(t("share.exportAllBtn"))}</button>
        <button type="button" class="share-btn" id="btn-groups-import-json">${escapeHtml(t("share.importJsonBtn"))}</button>
      </div>
      ${listHtml}
    `;

    document.getElementById("btn-groups-create").addEventListener("click", () => openGroupFormModal(null));
    document.getElementById("btn-groups-export-all").addEventListener("click", () => exportTripAsJson({ includeAllGroups: true }));
    document.getElementById("btn-groups-import-json").addEventListener("click", triggerTripJsonImport);
    el.drawerBody.querySelectorAll(".group-card").forEach((card) => {
      card.addEventListener("click", () => {
        state.selectedGroupId = card.dataset.gid;
        if (state.appMode === "groups") {
          state.activeGroupMapFilterId = card.dataset.gid;
          renderGroupModeBar();
          focusGroupModeCamera(card.dataset.gid, 340);
          scheduleRender();
        }
        renderGroupsDrawer();
      });
    });
    el.drawerBody.querySelectorAll("[data-edit-gid]").forEach((btn) => {
      btn.addEventListener("click", (evt) => {
        evt.stopPropagation();
        const grp = state.groups.find((g) => g.id === btn.dataset.editGid);
        if (grp) openGroupFormModal(grp);
      });
    });
    el.drawerBody.querySelectorAll("[data-del-gid]").forEach((btn) => {
      btn.addEventListener("click", async (evt) => {
        evt.stopPropagation();
        const grp = state.groups.find((g) => g.id === btn.dataset.delGid);
        if (!grp || !window.FirebaseClient) return;
        if (!confirm(t("groups.deleteConfirm", { name: grp.name }))) return;
        if (state.activeGroupMapFilterId === grp.id) setGroupMapFilter(null);
        if (state.selectedGroupId === grp.id) state.selectedGroupId = null;
        await window.FirebaseClient.deleteGroup(grp.id).catch((err) => console.error(err));
      });
    });
  }

  function renderGroupColorSwatches() {
    if (!el.gfColorRow) return;
    const colors = (window.FirebaseClient && window.FirebaseClient.GROUP_COLORS) || [
      "#c0392b", "#d35400", "#27ae60", "#2980b9", "#8e44ad", "#16a085", "#c2185b", "#5d6d7e",
    ];
    el.gfColorRow.innerHTML = colors
      .map(
        (c) => `<button type="button" class="color-swatch${c === state.editingGroupColor ? " active" : ""}" data-color="${c}" style="background:${c}" aria-label="${c}"></button>`
      )
      .join("");
    el.gfColorRow.querySelectorAll(".color-swatch").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.editingGroupColor = btn.dataset.color;
        renderGroupColorSwatches();
      });
    });
  }

  function openGroupFormModal(groupObj) {
    if (!state.user) {
      openAuthModal({ openGroupsAfter: true });
      return;
    }
    state.editingGroupId = groupObj ? groupObj.id : null;
    state.editingGroupColor = (groupObj && groupObj.color) || "#c0392b";
    el.groupFormTitle.textContent = groupObj ? t("groups.editTitle") : t("groups.createTitle");
    el.gfName.value = groupObj ? groupObj.name : "";
    el.gfNote.value = groupObj ? (groupObj.note || "") : "";
    renderGroupColorSwatches();
    el.groupFormBackdrop.classList.remove("hidden");
    setTimeout(() => el.gfName.focus(), 40);
  }

  function closeGroupFormModal() {
    state.editingGroupId = null;
    el.groupFormBackdrop.classList.add("hidden");
  }

  function openGroupPickerModal(aid) {
    if (!state.user) {
      openAuthModal({ pendingAttractionId: aid });
      return;
    }
    const att = allAttractions().find((a) => a.id === aid);
    if (!att) return;
    state.pickerAttractionId = aid;
    state.pickerStationKey = null;
    state.pickerStationName = "";
    state.pickerBatchMode = false;
    const kicker = el.groupPickerBackdrop.querySelector(".drawer-kicker");
    if (kicker) kicker.textContent = t("groups.pickerTitle");
    el.gpAttractionName.textContent = attrName(att);
    if (el.gpQuickInput) el.gpQuickInput.value = "";
    renderGroupPickerList();
    el.groupPickerBackdrop.classList.remove("hidden");
  }

  function openGroupPickerModalForStation(stnKey, stnName) {
    if (!state.user) {
      openAuthModal({ pendingStationKey: stnKey, pendingStationName: stnName });
      return;
    }
    state.pickerAttractionId = null;
    state.pickerStationKey = stnKey;
    state.pickerStationName = stnName;
    state.pickerBatchMode = false;
    const kicker = el.groupPickerBackdrop.querySelector(".drawer-kicker");
    if (kicker) kicker.textContent = t("groups.pickerStationTitle");
    el.gpAttractionName.textContent = `🚉 ${stnName}`;
    if (el.gpQuickInput) el.gpQuickInput.value = "";
    renderGroupPickerList();
    el.groupPickerBackdrop.classList.remove("hidden");
  }

  function openGroupPickerModalBatch() {
    if (!state.batchSelectedSpots.size && !state.batchSelectedStations.size) return;
    if (!state.user) {
      openAuthModal({ openBatchPickerAfter: true });
      return;
    }
    state.pickerAttractionId = null;
    state.pickerStationKey = null;
    state.pickerStationName = "";
    state.pickerBatchMode = true;
    const kicker = el.groupPickerBackdrop.querySelector(".drawer-kicker");
    if (kicker) kicker.textContent = t("groups.batchPickerTitle");
    el.gpAttractionName.textContent = formatBatchSummary();
    if (el.gpQuickInput) el.gpQuickInput.value = "";
    renderGroupPickerList();
    el.groupPickerBackdrop.classList.remove("hidden");
  }

  function closeGroupPickerModal() {
    state.pickerAttractionId = null;
    state.pickerStationKey = null;
    state.pickerStationName = "";
    state.pickerBatchMode = false;
    el.groupPickerBackdrop.classList.add("hidden");
  }

  function renderGroupPickerList() {
    if (!el.gpList || (!state.pickerBatchMode && !state.pickerAttractionId && !state.pickerStationKey)) return;

    if (!state.groups.length) {
      el.gpList.innerHTML = `<p style="font-size:13px;color:var(--ink-muted);text-align:center;padding:12px 0;">${escapeHtml(t("groups.emptyGroups"))}</p>`;
      return;
    }

    if (state.pickerBatchMode) {
      const batchSpots = Array.from(state.batchSelectedSpots);
      const batchStns = Array.from(state.batchSelectedStations);
      el.gpList.innerHTML = state.groups
        .map((g) => {
          const gSpots = new Set(g.attractionIds || []);
          const gStns = new Set(g.stationIds || []);
          const allSpotsIn = batchSpots.every((id) => gSpots.has(id));
          const allStnsIn = batchStns.every((sk) => gStns.has(sk));
          const checked = allSpotsIn && allStnsIn && (batchSpots.length + batchStns.length > 0);
          return `
            <label class="gp-item${checked ? " checked" : ""}" data-gp-gid="${escapeHtml(g.id)}">
              <div class="gp-item-left">
                <input type="checkbox" ${checked ? "checked" : ""} data-gp-check="${escapeHtml(g.id)}" />
                <span class="group-dot" style="background:${escapeHtml(g.color || "#c0392b")}"></span>
                <span class="gp-item-name">${escapeHtml(g.name)}</span>
              </div>
              <span class="gp-item-count">${escapeHtml(formatGroupSummaryCount(g))}</span>
            </label>
          `;
        })
        .join("");

      el.gpList.querySelectorAll("[data-gp-check]").forEach((cb) => {
        cb.addEventListener("change", async () => {
          const gid = cb.dataset.gpCheck;
          const grp = state.groups.find((g) => g.id === gid);
          if (!grp || !window.FirebaseClient) return;
          const ops = [];
          if (batchSpots.length) {
            const setA = new Set(grp.attractionIds || []);
            batchSpots.forEach((id) => (cb.checked ? setA.add(id) : setA.delete(id)));
            ops.push(window.FirebaseClient.setGroupAttractions(gid, Array.from(setA)));
          }
          if (batchStns.length) {
            const setS = new Set(grp.stationIds || []);
            batchStns.forEach((sk) => (cb.checked ? setS.add(sk) : setS.delete(sk)));
            ops.push(window.FirebaseClient.setGroupStations(gid, Array.from(setS)));
          }
          await Promise.all(ops).catch((err) => console.error(err));
        });
      });
      return;
    }

    const isStn = Boolean(state.pickerStationKey);
    const targetId = isStn ? state.pickerStationKey : state.pickerAttractionId;

    el.gpList.innerHTML = state.groups
      .map((g) => {
        const list = isStn ? (g.stationIds || []) : (g.attractionIds || []);
        const checked = list.includes(targetId);
        return `
          <label class="gp-item${checked ? " checked" : ""}" data-gp-gid="${escapeHtml(g.id)}">
            <div class="gp-item-left">
              <input type="checkbox" ${checked ? "checked" : ""} data-gp-check="${escapeHtml(g.id)}" />
              <span class="group-dot" style="background:${escapeHtml(g.color || "#c0392b")}"></span>
              <span class="gp-item-name">${escapeHtml(g.name)}</span>
            </div>
            <span class="gp-item-count">${escapeHtml(formatGroupSummaryCount(g))}</span>
          </label>
        `;
      })
      .join("");

    el.gpList.querySelectorAll("[data-gp-check]").forEach((cb) => {
      cb.addEventListener("change", async () => {
        const gid = cb.dataset.gpCheck;
        const grp = state.groups.find((g) => g.id === gid);
        if (!grp || !window.FirebaseClient) return;
        const set = new Set(isStn ? (grp.stationIds || []) : (grp.attractionIds || []));
        if (cb.checked) set.add(targetId);
        else set.delete(targetId);
        if (isStn) {
          await window.FirebaseClient.setGroupStations(gid, Array.from(set)).catch((err) => console.error(err));
        } else {
          await window.FirebaseClient.setGroupAttractions(gid, Array.from(set)).catch((err) => console.error(err));
        }
      });
    });
  }

  function initFirebaseBridge() {
    const attach = () => {
      const fb = window.FirebaseClient;
      if (!fb) return;

      fb.onAuthChange((user) => {
        state.user = user;
        updateAuthUI();
        if (user) {
          if (state.mergedCloudFavsUid !== user.uid) {
            state.mergedCloudFavsUid = user.uid;
            fb.syncUserProfileAndFavorites(Array.from(state.favorites), { recordLogin: true }).catch(() => {});
          }
          loadMyCommunityAttractions();
        } else {
          state.groups = [];
          state.groupsCacheVer++;
          state.groupMapItemsCache = null;
          state.selectedGroupId = null;
          state.activeGroupMapFilterId = null;
          state.mergedCloudFavsUid = null;
          state.myCommunityAtts = [];
          invalidateAttractionCache();
          updateGroupFilterBanner();
          updateGroupsCount();
        }
        if (state.appMode === "groups") renderGroupModeBar();
        if (state.mode === "groups" || state.appMode === "groups") renderGroupsDrawer();
        else if (state.mode === "favorites") renderFavoritesDrawer();
        else refreshPrefectureCards();
        if (state.activeDetailId) updateDetailGroupButton(state.activeDetailId);
      });

      fb.onGroupsChange((groups) => {
        state.groups = Array.isArray(groups) ? groups : [];
        rebuildGroupCountCache();
        updateGroupsCount();
        if (state.activeGroupMapFilterId && !state.groups.some((g) => g.id === state.activeGroupMapFilterId)) {
          state.activeGroupMapFilterId = null;
        }
        updateGroupFilterBanner();
        if (state.appMode === "groups") renderGroupModeBar();
        if (!el.drawer.classList.contains("closed")) {
          if (state.mode === "groups") renderGroupsDrawer();
          else if (state.appMode === "railway" && state.selectedRailStationIdx != null) renderRailwayDrawer();
          else if (state.appMode === "attractions" && state.selectedRegionStationIdx != null) renderStationDetailInDrawer(state.selectedRegionStationIdx, { mode: "region" });
          else if (state.mode === "favorites") renderFavoritesDrawer();
          else refreshPrefectureCards();
        }
        if (state.activeDetailId && !el.detailBackdrop.classList.contains("hidden")) {
          updateDetailGroupButton(state.activeDetailId);
        }
        if ((state.pickerBatchMode || state.pickerAttractionId || state.pickerStationKey) && !el.groupPickerBackdrop.classList.contains("hidden")) {
          renderGroupPickerList();
        }
        scheduleRender();
      });

      fb.onCloudFavoritesChange((cloudFavs) => {
        if (!Array.isArray(cloudFavs)) return;
        let changed = false;
        for (const id of cloudFavs) {
          if (!state.favorites.has(id)) {
            state.favorites.add(id);
            changed = true;
          }
        }
        if (changed) {
          updateFavCount();
          if (typeof saveWebStore === "function") saveWebStore();
          if (state.mode === "favorites") renderFavoritesDrawer();
          else syncFavHearts();
          if (state.activeDetailId) updateDetailFavButton(state.activeDetailId);
        }
      });

      fb.onSyncStatusChange((status) => {
        if (!el.authDdSync) return;
        const syncing = status === "syncing";
        el.authDdSync.classList.toggle("syncing", syncing);
        el.authDdSync.textContent = syncing ? t("auth.syncing") : t("auth.synced");
      });
    };

    if (window.FirebaseClient) attach();
    else window.addEventListener("firebase-client-ready", attach, { once: true });
  }

  /* ==================== User Feedback & Admin Dashboard ==================== */
  function syncFeedbackFormUI() {
    document.querySelectorAll("[data-fb-cat]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.fbCat === state.feedbackCategory);
    });
    document.querySelectorAll("[data-star]").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.star) <= state.feedbackRating);
    });
    if (el.fbCharCount && el.fbMessage) {
      el.fbCharCount.textContent = `${el.fbMessage.value.length} / 1000`;
    }
  }

  function openFeedbackModal() {
    if (!state.user) {
      openAuthModal({ openFeedbackAfter: true });
      return;
    }
    if (!el.feedbackBackdrop) return;
    state.feedbackCategory = "suggestion";
    state.feedbackRating = 5;
    if (el.fbMessage) el.fbMessage.value = "";
    if (el.fbSuccessBox) el.fbSuccessBox.classList.add("hidden");
    if (el.fbErrorBox) el.fbErrorBox.classList.add("hidden");
    syncFeedbackFormUI();
    el.feedbackBackdrop.classList.remove("hidden");
    setTimeout(() => el.fbMessage && el.fbMessage.focus(), 50);
  }

  function closeFeedbackModal() {
    if (el.feedbackBackdrop) el.feedbackBackdrop.classList.add("hidden");
  }

  function formatDateTime(ms) {
    if (!ms) return "—";
    try {
      const d = new Date(ms);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      const hh = String(d.getHours()).padStart(2, "0");
      const mm = String(d.getMinutes()).padStart(2, "0");
      return `${y}-${m}-${day} ${hh}:${mm}`;
    } catch (_) {
      return "—";
    }
  }

  function fbCategoryLabel(cat) {
    const map = {
      suggestion: "feedback.catSuggestion",
      bug: "feedback.catBug",
      attraction: "feedback.catAttraction",
      railway: "feedback.catRailway",
      other: "feedback.catOther",
    };
    return t(map[cat] || "feedback.catOther");
  }

  function openAdminDashboard() {
    if (!window.FirebaseClient || !window.FirebaseClient.isAdmin()) return;
    if (!el.adminBackdrop) return;
    el.adminBackdrop.classList.remove("hidden");
    loadAdminDashboard();
  }

  function closeAdminDashboard() {
    if (el.adminBackdrop) el.adminBackdrop.classList.add("hidden");
  }

  async function loadAdminDashboard() {
    if (!window.FirebaseClient || !window.FirebaseClient.isAdmin()) return;
    state.adminLoading = true;
    state.adminError = "";
    renderAdminDashboard();
    try {
      state.adminData = await window.FirebaseClient.fetchAdminDashboardData();
    } catch (err) {
      console.error("Admin load error:", err);
      state.adminError = (err && err.message) || String(err);
    } finally {
      state.adminLoading = false;
      renderAdminDashboard();
    }
  }

  function renderAdminDashboard() {
    if (!el.adminBody) return;
    if (state.adminLoading && !state.adminData) {
      el.adminBody.innerHTML = `<div class="guide-card"><div class="spinner" style="margin:0 auto 12px"></div><p>${escapeHtml(t("admin.loading"))}</p></div>`;
      return;
    }
    if (state.adminError) {
      el.adminBody.innerHTML = `<div class="auth-error-box">${escapeHtml(t("admin.loadError", { msg: state.adminError }))}</div>`;
      return;
    }
    const data = state.adminData || { users: [], feedbacks: [], communityAttractions: [], dailyTraffic: [] };
    const users = data.users || [];
    const feedbacks = data.feedbacks || [];
    const submissions = data.communityAttractions || [];
    const dailyTraffic = data.dailyTraffic || [];
    const todayKey = data.todayKey || "";
    const todayRow = dailyTraffic.find((r) => r.dateKey === todayKey) || { visits: 0, uniqueVisitors: 0, guestVisits: 0, signedInVisits: 0 };
    const totalUnique = dailyTraffic.reduce((sum, r) => sum + (r.uniqueVisitors || 0), 0);
    const totalVisits = dailyTraffic.reduce((sum, r) => sum + (r.visits || 0), 0);
    const totalGuests = dailyTraffic.reduce((sum, r) => sum + (r.guestVisits || 0), 0);
    const pendingSubsCount = submissions.filter((s) => s.status === "pending").length;

    const now = Date.now();
    const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
    const active7d = users.filter((u) => (u.lastLoginAtMs || 0) >= sevenDaysAgo).length;
    const openCount = feedbacks.filter((f) => f.status === "open").length;
    const avgRating = feedbacks.length
      ? (feedbacks.reduce((sum, f) => sum + (f.rating || 0), 0) / feedbacks.length).toFixed(1)
      : "—";

    const kpiHtml = `
      <div class="admin-kpi-grid">
        <div class="admin-kpi-card">
          <div class="admin-kpi-label">${escapeHtml(t("admin.statTodayVisitors"))}</div>
          <div class="admin-kpi-val emerald">${todayRow.uniqueVisitors}</div>
          <div class="admin-kpi-sub">${escapeHtml(t("admin.statVisitorSub", { v: todayRow.visits, g: todayRow.guestVisits }))}</div>
        </div>
        <div class="admin-kpi-card">
          <div class="admin-kpi-label">${escapeHtml(t("admin.statTotalVisitors"))}</div>
          <div class="admin-kpi-val emerald">${totalUnique}</div>
          <div class="admin-kpi-sub">${escapeHtml(t("admin.statVisitorSub", { v: totalVisits, g: totalGuests }))}</div>
        </div>
        <div class="admin-kpi-card">
          <div class="admin-kpi-label">${escapeHtml(t("admin.statTotalUsers"))}</div>
          <div class="admin-kpi-val">${users.length}</div>
          <div class="admin-kpi-sub">${escapeHtml(t("admin.statActive7d"))}: ${active7d}</div>
        </div>
        <div class="admin-kpi-card">
          <div class="admin-kpi-label">${escapeHtml(t("admin.statTotalFb"))}</div>
          <div class="admin-kpi-val accent">${feedbacks.length}${openCount ? ` <span style="font-size:13px;font-weight:700">(${openCount} ${escapeHtml(t("admin.statusOpen"))})</span>` : ""}</div>
          <div class="admin-kpi-sub">★ ${escapeHtml(avgRating)}</div>
        </div>
      </div>
    `;

    const statusFiltersHtml = state.adminTab === "feedback"
      ? `
        <div class="admin-status-filters">
          ${["all", "open", "reviewed", "resolved"].map((st) => {
            const lblKey = st === "all" ? "admin.statusAll" : st === "open" ? "admin.statusOpen" : st === "reviewed" ? "admin.statusReviewed" : "admin.statusResolved";
            return `<button type="button" class="rail-toggle-chip${state.adminStatusFilter === st ? " active" : ""}" data-admin-st-filter="${st}">${escapeHtml(t(lblKey))}</button>`;
          }).join("")}
        </div>
      `
      : state.adminTab === "submissions"
        ? `
          <div class="admin-status-filters">
            ${["pending", "approved", "rejected", "all"].map((st) => {
              const lblKey = st === "all" ? "admin.statusAll" : st === "pending" ? "admin.subPending" : st === "approved" ? "admin.subApproved" : "admin.subRejected";
              return `<button type="button" class="rail-toggle-chip${state.adminSubStatusFilter === st ? " active" : ""}" data-admin-sub-filter="${st}">${escapeHtml(t(lblKey))}</button>`;
            }).join("")}
          </div>
        `
        : "";

    let listHtml = "";
    if (state.adminTab === "traffic") {
      if (!dailyTraffic.length) {
        listHtml = `<div class="guide-card"><div class="guide-icon">📈</div><p>${escapeHtml(t("admin.trafficEmpty"))}</p></div>`;
      } else {
        const recent = dailyTraffic.slice(0, 30);
        const maxVal = Math.max(1, ...recent.map((r) => Math.max(r.uniqueVisitors, r.visits)));
        listHtml = `
          <div class="admin-list">
            ${recent.map((r) => {
              const pct = Math.max(4, Math.round((r.visits / maxVal) * 100));
              const isToday = r.dateKey === todayKey;
              return `
                <div class="admin-traffic-row">
                  <div class="admin-traffic-top">
                    <span class="admin-traffic-date">${escapeHtml(r.dateKey)}${isToday ? " · TODAY" : ""}</span>
                    <span class="admin-traffic-num">👀 ${r.uniqueVisitors}</span>
                  </div>
                  <div class="admin-traffic-bar-bg"><div class="admin-traffic-bar-fill" style="width:${pct}%"></div></div>
                  <div class="admin-traffic-meta">${escapeHtml(t("admin.trafficRowMeta", { v: r.visits, g: r.guestVisits, s: r.signedInVisits }))}</div>
                </div>
              `;
            }).join("")}
          </div>
        `;
      }
    } else if (state.adminTab === "submissions") {
      const filteredSubs = submissions.filter((s) => state.adminSubStatusFilter === "all" || s.status === state.adminSubStatusFilter);
      if (!filteredSubs.length) {
        listHtml = `<div class="guide-card"><div class="guide-icon">📍</div><p>${escapeHtml(t("admin.subEmpty"))}</p></div>`;
      } else {
        listHtml = `
          <div class="admin-list">
            ${filteredSubs.map((s) => {
              const pref = state.prefByCode.get(s.prefCode);
              const locStr = `${pref ? prefName(pref) : s.prefCode} › ${s.municipalityName}`;
              const stClass = s.status === "pending" ? " pending" : s.status === "rejected" ? " rejected" : "";
              const stText = s.status === "pending" ? t("admin.subPending") : s.status === "approved" ? t("admin.subApproved") : t("admin.subRejected");
              const thumbsHtml = (s.images || []).length
                ? `<div class="admin-sub-thumbs">${s.images.map((u, idx) => `<img src="${escapeHtml(u)}" data-sub-lb-id="${escapeHtml(s.docId)}" data-sub-lb-idx="${idx}" alt="" referrerpolicy="no-referrer" />`).join("")}</div>`
                : "";
              const gpsHtml = (typeof s.lat === "number" && typeof s.lon === "number")
                ? `<div class="admin-sub-gps">📍 ${s.lat.toFixed(5)}, ${s.lon.toFixed(5)} · <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.lat},${s.lon}`)}" target="_blank" rel="noopener noreferrer">Google Maps ↗</a></div>`
                : "";
              return `
                <div class="admin-fb-card">
                  <div class="admin-fb-head">
                    <div>
                      <div class="admin-user-name">${escapeHtml(s.name)} <span class="comm-badge${stClass}">${escapeHtml(stText)}</span></div>
                      <div class="admin-user-sub">${escapeHtml(locStr)} · ${escapeHtml(s.category)} · ${escapeHtml(s.authorName || s.authorEmail)} (${escapeHtml(formatDateTime(s.createdAtMs))})</div>
                      ${gpsHtml}
                    </div>
                  </div>
                  ${s.tagline ? `<div style="font-size:12.5px;font-weight:700;color:var(--indigo);">${escapeHtml(s.tagline)}</div>` : ""}
                  <div class="admin-fb-msg">${escapeHtml(s.description)}</div>
                  ${thumbsHtml}
                  <div class="admin-fb-foot">
                    <div class="admin-status-group">
                      ${s.status !== "approved" ? `<button type="button" class="admin-approve-btn" data-sub-set-id="${escapeHtml(s.docId)}" data-sub-set-pref="${escapeHtml(s.prefCode)}" data-sub-set-st="approved">${escapeHtml(t("admin.subApproveBtn"))}</button>` : ""}
                      ${s.status !== "rejected" ? `<button type="button" class="admin-reject-btn" data-sub-set-id="${escapeHtml(s.docId)}" data-sub-set-pref="${escapeHtml(s.prefCode)}" data-sub-set-st="rejected">${escapeHtml(t("admin.subRejectBtn"))}</button>` : ""}
                    </div>
                    <button type="button" class="group-icon-btn danger" data-sub-del-id="${escapeHtml(s.docId)}" data-sub-del-pref="${escapeHtml(s.prefCode)}">✕</button>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        `;
      }
    } else if (state.adminTab === "feedback") {
      const filteredFb = feedbacks.filter((f) => state.adminStatusFilter === "all" || f.status === state.adminStatusFilter);
      if (!filteredFb.length) {
        listHtml = `<div class="guide-card"><div class="guide-icon">💬</div><p>${escapeHtml(t("admin.emptyFeedback"))}</p></div>`;
      } else {
        listHtml = `
          <div class="admin-list">
            ${filteredFb.map((f) => {
              const stars = "★".repeat(f.rating || 0) + "☆".repeat(Math.max(0, 5 - (f.rating || 0)));
              const avatar = f.photoURL || "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><rect width="36" height="36" rx="18" fill="#24476e"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#fff" font-size="15" font-family="sans-serif">${escapeHtml((f.displayName || f.email || "U").slice(0, 1).toUpperCase())}</text></svg>`);
              return `
                <div class="admin-fb-card">
                  <div class="admin-fb-head">
                    <div class="admin-user-row">
                      <img class="admin-avatar" src="${escapeHtml(avatar)}" alt="" referrerpolicy="no-referrer" />
                      <div>
                        <div class="admin-user-name">${escapeHtml(f.displayName || f.email || f.uid)}</div>
                        <div class="admin-user-sub">${escapeHtml(f.email)} · ${escapeHtml(formatDateTime(f.createdAtMs))}${f.pageContext ? ` · ${escapeHtml(f.pageContext)}` : ""}</div>
                      </div>
                    </div>
                    <div class="admin-fb-badges">
                      <span class="admin-cat-badge">${escapeHtml(fbCategoryLabel(f.category))}</span>
                      <span class="admin-stars" aria-label="${f.rating}/5">${stars}</span>
                    </div>
                  </div>
                  <div class="admin-fb-msg">${escapeHtml(f.message)}</div>
                  <div class="admin-fb-foot">
                    <div class="admin-status-group">
                      ${["open", "reviewed", "resolved"].map((st) => {
                        const lblKey = st === "open" ? "admin.statusOpen" : st === "reviewed" ? "admin.statusReviewed" : "admin.statusResolved";
                        return `<button type="button" class="admin-st-btn ${st}${f.status === st ? " active" : ""}" data-fb-set-id="${escapeHtml(f.id)}" data-fb-set-st="${st}">${escapeHtml(t(lblKey))}</button>`;
                      }).join("")}
                    </div>
                    <button type="button" class="group-icon-btn danger" data-fb-del-id="${escapeHtml(f.id)}">✕</button>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        `;
      }
    } else {
      if (!users.length) {
        listHtml = `<div class="guide-card"><div class="guide-icon">👥</div><p>${escapeHtml(t("admin.emptyUsers"))}</p></div>`;
      } else {
        listHtml = `
          <div class="admin-list">
            ${users.map((u) => {
              const avatar = u.photoURL || "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><rect width="36" height="36" rx="18" fill="#24476e"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#fff" font-size="15" font-family="sans-serif">${escapeHtml((u.displayName || u.email || "U").slice(0, 1).toUpperCase())}</text></svg>`);
              return `
                <div class="admin-user-card">
                  <div class="admin-user-row">
                    <img class="admin-avatar" src="${escapeHtml(avatar)}" alt="" referrerpolicy="no-referrer" />
                    <div>
                      <div class="admin-user-name">${escapeHtml(u.displayName || u.email || u.uid)}</div>
                      <div class="admin-user-sub">${escapeHtml(u.email)} · ${escapeHtml(t("admin.userFavs", { n: u.favCount }))}</div>
                    </div>
                  </div>
                  <div class="admin-user-stats">
                    <span>${escapeHtml(t("admin.userLastActive", { time: formatDateTime(u.lastLoginAtMs) }))}</span>
                    <span>${escapeHtml(t("admin.userJoined", { time: formatDateTime(u.createdAtMs) }))}</span>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        `;
      }
    }

    el.adminBody.innerHTML = `
      ${kpiHtml}
      <div class="admin-tabs-bar">
        <div class="admin-tabs">
          <button type="button" class="admin-tab-btn${state.adminTab === "traffic" ? " active" : ""}" data-admin-tab="traffic">${escapeHtml(t("admin.tabTraffic", { n: dailyTraffic.length }))}</button>
          <button type="button" class="admin-tab-btn${state.adminTab === "feedback" ? " active" : ""}" data-admin-tab="feedback">${escapeHtml(t("admin.tabFeedback", { n: feedbacks.length }))}</button>
          <button type="button" class="admin-tab-btn${state.adminTab === "submissions" ? " active" : ""}" data-admin-tab="submissions">${escapeHtml(t("admin.tabSubmissions", { n: pendingSubsCount || submissions.length }))}</button>
          <button type="button" class="admin-tab-btn${state.adminTab === "users" ? " active" : ""}" data-admin-tab="users">${escapeHtml(t("admin.tabUsers", { n: users.length }))}</button>
        </div>
        ${statusFiltersHtml}
      </div>
      ${listHtml}
    `;

    el.adminBody.querySelectorAll("[data-admin-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.adminTab = btn.dataset.adminTab;
        renderAdminDashboard();
      });
    });
    el.adminBody.querySelectorAll("[data-admin-st-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.adminStatusFilter = btn.dataset.adminStFilter;
        renderAdminDashboard();
      });
    });
    el.adminBody.querySelectorAll("[data-admin-sub-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.adminSubStatusFilter = btn.dataset.adminSubFilter;
        renderAdminDashboard();
      });
    });
    el.adminBody.querySelectorAll("[data-sub-lb-id]").forEach((img) => {
      img.addEventListener("click", () => {
        const sub = (state.adminData?.communityAttractions || []).find((x) => x.docId === img.dataset.subLbId);
        if (sub && sub.images.length) openLightbox(sub.images, sub.name, Number(img.dataset.subLbIdx));
      });
    });
    el.adminBody.querySelectorAll("[data-sub-set-id]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const docId = btn.dataset.subSetId;
        const pCode = btn.dataset.subSetPref;
        const nextSt = btn.dataset.subSetSt;
        try {
          await window.FirebaseClient.updateCommunityAttractionStatus(docId, nextSt);
          const item = (state.adminData?.communityAttractions || []).find((x) => x.docId === docId);
          if (item) item.status = nextSt;
          // Refresh that prefecture's cache so approved spots show up live right away
          state.loadedCommunityPrefs.delete(pCode);
          state.communityByPref.delete(pCode);
          invalidateAttractionCache();
          loadMyCommunityAttractions();
          renderAdminDashboard();
        } catch (err) {
          console.error(err);
        }
      });
    });
    el.adminBody.querySelectorAll("[data-sub-del-id]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const docId = btn.dataset.subDelId;
        const pCode = btn.dataset.subDelPref;
        if (!confirm(t("admin.subDeleteConfirm"))) return;
        try {
          await window.FirebaseClient.deleteCommunityAttraction(docId);
          if (state.adminData) {
            state.adminData.communityAttractions = state.adminData.communityAttractions.filter((x) => x.docId !== docId);
          }
          removeCommunityAttractionLocal(`comm-${docId}`, pCode);
          renderAdminDashboard();
        } catch (err) {
          console.error(err);
        }
      });
    });
    el.adminBody.querySelectorAll("[data-fb-set-id]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const fid = btn.dataset.fbSetId;
        const nextSt = btn.dataset.fbSetSt;
        try {
          await window.FirebaseClient.updateFeedbackStatus(fid, nextSt);
          const item = (state.adminData?.feedbacks || []).find((x) => x.id === fid);
          if (item) item.status = nextSt;
          renderAdminDashboard();
        } catch (err) {
          console.error(err);
        }
      });
    });
    el.adminBody.querySelectorAll("[data-fb-del-id]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const fid = btn.dataset.fbDelId;
        if (!confirm(t("admin.deleteConfirm"))) return;
        try {
          await window.FirebaseClient.deleteFeedback(fid);
          if (state.adminData) {
            state.adminData.feedbacks = state.adminData.feedbacks.filter((x) => x.id !== fid);
          }
          renderAdminDashboard();
        } catch (err) {
          console.error(err);
        }
      });
    });
  }

  /* ==================== Railway Mode Engine (All 607 Operating Lines & 9,048 Stations) ==================== */
  const RAIL_CAT_DRAW_ORDER = { third: 0, private: 1, jr: 2, tram: 3, subway: 4, shinkansen: 5 };
  const RAIL_CAT_PRIORITY = { shinkansen: 5, subway: 4, tram: 3, jr: 2, private: 1, third: 0 };

  function railCatLabel(cat) {
    const map = {
      shinkansen: "rail.catShinkansen",
      jr: "rail.catJr",
      subway: "rail.catSubway",
      private: "rail.catPrivate",
      third: "rail.catThird",
      tram: "rail.catTram",
    };
    return t(map[cat] || "rail.catPrivate");
  }

  function railClassLabel(rc) {
    return t(`rail.rc${rc}`);
  }

  function updateRailHintText() {
    if (state.appMode !== "railway") return;
    if (state.selectedRailLineId != null) {
      const l = state.railCompiledById.get(state.selectedRailLineId);
      if (l) {
        el.mapHintText.textContent = t("rail.hintLine", { name: l.name, n: l.stns.length });
        return;
      }
    }
    el.mapHintText.textContent = t("rail.hintOverview", {
      lines: state.railCompiledLines.length || 607,
      stations: state.railCompiledStations.length || 9048,
    });
  }

  let railLoadPromise = null;
  async function ensureRailwayDataLoaded(opts = { silent: false }) {
    if (state.railLoaded) return;
    if (railLoadPromise) return railLoadPromise;
    state.railLoading = true;
    const silent = Boolean(opts && opts.silent);
    if (!silent) {
      el.loading.classList.remove("hidden", "done");
      const pEl = el.loading.querySelector("p");
      if (pEl) pEl.textContent = t("rail.loading");
    }
    railLoadPromise = (async () => {
      try {
        const [linesPayload, stationsArr, trainTypesMap] = await Promise.all([
          fetch("./data/rail_lines.json?v=1798477513").then((r) => r.json()),
          fetch("./data/rail_stations.json?v=1798477513").then((r) => r.json()),
          fetch("./data/rail_train_types.json?v=1798477513").then((r) => r.json()).catch(() => ({})),
        ]);
        state.rawRailMeta = linesPayload.meta || null;
        state.rawRailLines = Array.isArray(linesPayload.lines) ? linesPayload.lines : [];
        state.rawRailStations = Array.isArray(stationsArr) ? stationsArr : [];
        state.railTrainTypes = (trainTypesMap && typeof trainTypesMap === "object") ? trainTypesMap : {};
        compileAllRailways();
        buildRailGraph();
        state.railLoaded = true;
      } catch (err) {
        console.error("Failed to load railway data:", err);
      } finally {
        state.railLoading = false;
        railLoadPromise = null;
        if (!silent) {
          el.loading.classList.add("done");
          setTimeout(() => el.loading.classList.add("hidden"), 180);
        }
      }
    })();
    return railLoadPromise;
  }

  function compileAllRailways() {
    if (!state.rawRailLines.length) return;
    const compiledLines = [];
    const byId = new Map();
    const batchMap = new Map();

    for (let i = 0; i < state.rawRailLines.length; i++) {
      const raw = state.rawRailLines[i];
      const path = new Path2D();
      const projSegs = [];
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

      for (let sIdx = 0; sIdx < raw.segs.length; sIdx++) {
        const flat = raw.segs[sIdx];
        const pFlat = new Float32Array(flat.length);
        for (let j = 0; j < flat.length; j += 2) {
          const [px, py] = project(flat[j], flat[j + 1]);
          pFlat[j] = px;
          pFlat[j + 1] = py;
          if (j === 0) path.moveTo(px, py);
          else path.lineTo(px, py);
          if (px < minX) minX = px;
          if (px > maxX) maxX = px;
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;
        }
        projSegs.push(pFlat);
      }

      const item = {
        id: raw.id,
        name: raw.name,
        op: raw.op,
        cat: raw.cat,
        rc: raw.rc,
        col: raw.col,
        km: typeof raw.km === "number" ? raw.km : 0,
        regs: Array.isArray(raw.regs) ? raw.regs : [],
        path2d: path,
        bbox: [minX, minY, maxX, maxY],
        projSegs,
        stns: raw.stns || [],
        nearAtts: raw.nearAtts || [],
      };
      compiledLines.push(item);
      byId.set(item.id, item);

      const bKey = `${item.cat}|${item.col}`;
      let batch = batchMap.get(bKey);
      if (!batch) {
        batch = { cat: item.cat, col: item.col, path2d: new Path2D() };
        batchMap.set(bKey, batch);
      }
      batch.path2d.addPath(path);
    }

    const batches = Array.from(batchMap.values()).sort(
      (a, b) => (RAIL_CAT_DRAW_ORDER[a.cat] || 0) - (RAIL_CAT_DRAW_ORDER[b.cat] || 0)
    );

    const compiledStns = new Array(state.rawRailStations.length);
    const stnIdxByKey = new Map();
    const catBit = { shinkansen: 1, jr: 2, subway: 4, private: 8, tram: 16 };
    for (let i = 0; i < state.rawRailStations.length; i++) {
      const s = state.rawRailStations[i];
      const [px, py] = project(s[1], s[2]);
      const lines = s[3] || [];
      const sKey = `stn:${s[0]}@${s[1]},${s[2]}`;
      let catMask = 0;
      for (let li = 0; li < lines.length; li++) {
        const ll = byId.get(lines[li]);
        if (ll && catBit[ll.cat]) catMask |= catBit[ll.cat];
      }
      compiledStns[i] = { idx: i, name: s[0], key: sKey, x: px, y: py, lines, catMask };
      if (!stnIdxByKey.has(sKey)) stnIdxByKey.set(sKey, i);
    }

    state.railCompiledLines = compiledLines;
    state.railCompiledById = byId;
    state.railBatches = batches;
    state.railCompiledStations = compiledStns;
    state.railStationIdxByKey = stnIdxByKey;
    state.districtClipCache = null;
    state.railSpotsCache = null;
    buildRailSpatialIndex();
    rebuildActiveRoutePaths();
  }

  const RAIL_STN_CELL = 24;
  const RAIL_LINE_CELL = 32;

  function buildRailSpatialIndex() {
    const stnGrid = new Map();
    for (let i = 0; i < state.railCompiledStations.length; i++) {
      const s = state.railCompiledStations[i];
      const key = `${Math.floor(s.x / RAIL_STN_CELL)},${Math.floor(s.y / RAIL_STN_CELL)}`;
      let arr = stnGrid.get(key);
      if (!arr) { arr = []; stnGrid.set(key, arr); }
      arr.push(s);
    }
    state.railStationGrid = stnGrid;

    const lineGrid = new Map();
    for (let i = 0; i < state.railCompiledLines.length; i++) {
      const l = state.railCompiledLines[i];
      const b = l.bbox;
      const gx0 = Math.floor(b[0] / RAIL_LINE_CELL);
      const gx1 = Math.floor(b[2] / RAIL_LINE_CELL);
      const gy0 = Math.floor(b[1] / RAIL_LINE_CELL);
      const gy1 = Math.floor(b[3] / RAIL_LINE_CELL);
      // Guard huge boxes (cap cell span cleanly)
      for (let gx = gx0; gx <= gx1; gx++) {
        for (let gy = gy0; gy <= gy1; gy++) {
          const key = `${gx},${gy}`;
          let arr = lineGrid.get(key);
          if (!arr) { arr = []; lineGrid.set(key, arr); }
          arr.push(l);
        }
      }
    }
    state.railLineGrid = lineGrid;
  }

  /* -------------------- Nationwide Rail Graph & Fast Dijkstra Router -------------------- */
  function haversineKm(lon1, lat1, lon2, lat2) {
    const dLat = (lat2 - lat1) * DEG;
    const dLon = (lon2 - lon1) * DEG;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * DEG) * Math.cos(lat2 * DEG) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function buildRailGraph() {
    const nStns = state.rawRailStations.length;
    if (!nStns) return;
    const adj = Array.from({ length: nStns }, () => []);

    // 1. Add rail track edges along every operating line
    for (let i = 0; i < state.rawRailLines.length; i++) {
      const l = state.rawRailLines[i];
      const stns = l.stns || [];
      if (stns.length < 2) continue;
      const maxEdgeKm = l.cat === "shinkansen" ? 185 : 55;

      for (let j = 0; j < stns.length - 1; j++) {
        const a = stns[j];
        const b = stns[j + 1];
        if (a === b) continue;
        const sa = state.rawRailStations[a];
        const sb = state.rawRailStations[b];
        if (!sa || !sb) continue;
        const distKm = haversineKm(sa[1], sa[2], sb[1], sb[2]);
        if (distKm > maxEdgeKm) continue;
        adj[a].push({ to: b, lineId: l.id, cat: l.cat, distKm, isWalk: false });
        adj[b].push({ to: a, lineId: l.id, cat: l.cat, distKm, isWalk: false });
      }

      // Close loop lines (e.g. Yamanote Line, Osaka Loop Line, Oedo Line)
      if (stns.length >= 10) {
        const a = stns[0];
        const b = stns[stns.length - 1];
        const sa = state.rawRailStations[a];
        const sb = state.rawRailStations[b];
        if (sa && sb) {
          const loopKm = haversineKm(sa[1], sa[2], sb[1], sb[2]);
          if (loopKm <= 4.0) {
            adj[a].push({ to: b, lineId: l.id, cat: l.cat, distKm: loopKm, isWalk: false });
            adj[b].push({ to: a, lineId: l.id, cat: l.cat, distKm: loopKm, isWalk: false });
          }
        }
      }
    }

    // 2. Add short walking transfer edges (<= 320m) via spatial grid hash (e.g. JR Osaka <-> Umeda)
    const cell = 0.004;
    const grid = new Map();
    for (let i = 0; i < nStns; i++) {
      const s = state.rawRailStations[i];
      const gx = Math.floor(s[1] / cell);
      const gy = Math.floor(s[2] / cell);
      const key = `${gx},${gy}`;
      let arr = grid.get(key);
      if (!arr) { arr = []; grid.set(key, arr); }
      arr.push(i);
    }

    for (let i = 0; i < nStns; i++) {
      const si = state.rawRailStations[i];
      const gx = Math.floor(si[1] / cell);
      const gy = Math.floor(si[2] / cell);
      const linesI = new Set(si[3] || []);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const bucket = grid.get(`${gx + dx},${gy + dy}`);
          if (!bucket) continue;
          for (let k = 0; k < bucket.length; k++) {
            const j = bucket[k];
            if (j <= i) continue;
            const sj = state.rawRailStations[j];
            const dKm = haversineKm(si[1], si[2], sj[1], sj[2]);
            if (dKm > 0.32) continue;
            const sharesLine = (sj[3] || []).some((lid) => linesI.has(lid));
            if (sharesLine) continue;
            adj[i].push({ to: j, lineId: -2, cat: "walk", distKm: dKm, isWalk: true });
            adj[j].push({ to: i, lineId: -2, cat: "walk", distKm: dKm, isWalk: true });
          }
        }
      }
    }

    state.railGraph = adj;
  }

  function findRailRoute(startIdx, endIdx, opts = { allowShinkansen: true }) {
    const adj = state.railGraph;
    if (!adj || startIdx == null || endIdx == null || startIdx === endIdx) return null;

    const SPEED = { shinkansen: 210, jr: 62, private: 48, third: 46, subway: 36, tram: 18 };
    const allowShink = opts.allowShinkansen !== false;

    // Min-heap of [cost, stnIdx, lineId]
    const heap = [[0, startIdx, -1]];
    const heapPush = (item) => {
      heap.push(item);
      let i = heap.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heap[p][0] <= heap[i][0]) break;
        const tmp = heap[p]; heap[p] = heap[i]; heap[i] = tmp;
        i = p;
      }
    };
    const heapPop = () => {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        let i = 0;
        const n = heap.length;
        while (true) {
          let l = (i << 1) + 1, r = l + 1, sm = i;
          if (l < n && heap[l][0] < heap[sm][0]) sm = l;
          if (r < n && heap[r][0] < heap[sm][0]) sm = r;
          if (sm === i) break;
          const tmp = heap[i]; heap[i] = heap[sm]; heap[sm] = tmp;
          i = sm;
        }
      }
      return top;
    };

    const stateKey = (s, lid) => s * 1000 + (lid + 5);
    const bestCost = new Map();
    const prevMap = new Map();
    const startKey = stateKey(startIdx, -1);
    bestCost.set(startKey, 0);

    let goalKey = null;
    while (heap.length) {
      const [cost, u, curLine] = heapPop();
      const uKey = stateKey(u, curLine);
      if (cost > (bestCost.get(uKey) ?? Infinity)) continue;
      if (u === endIdx) {
        goalKey = uKey;
        break;
      }

      const edges = adj[u];
      for (let i = 0; i < edges.length; i++) {
        const e = edges[i];
        if (!allowShink && e.cat === "shinkansen") continue;
        // Never chain two walks back-to-back
        if (e.isWalk && curLine === -2) continue;

        let stepCost;
        if (e.isWalk) {
          stepCost = 0.22 + e.distKm * 0.35;
        } else {
          const spd = SPEED[e.cat] || 42;
          const xfer = (curLine !== -1 && curLine !== -2 && curLine !== e.lineId) ? 0.14 : 0;
          stepCost = (e.distKm / spd) + 0.014 + xfer;
        }

        const nextCost = cost + stepCost;
        const vKey = stateKey(e.to, e.lineId);
        if (nextCost < (bestCost.get(vKey) ?? Infinity)) {
          bestCost.set(vKey, nextCost);
          prevMap.set(vKey, { prevKey: uKey, from: u, to: e.to, lineId: e.lineId, distKm: e.distKm, isWalk: e.isWalk });
          heapPush([nextCost, e.to, e.lineId]);
        }
      }
    }

    if (goalKey == null) return null;

    // Backtrack raw edges
    const rawSteps = [];
    let cur = goalKey;
    while (cur !== startKey) {
      const rec = prevMap.get(cur);
      if (!rec) break;
      rawSteps.push(rec);
      cur = rec.prevKey;
    }
    rawSteps.reverse();

    // Merge consecutive edges on the same rail line into clean legs
    const legs = [];
    let totalKm = 0;
    for (let i = 0; i < rawSteps.length; i++) {
      const st = rawSteps[i];
      totalKm += st.distKm;
      if (st.isWalk) {
        legs.push({ type: "walk", fromIdx: st.from, toIdx: st.to, distM: Math.max(30, Math.round(st.distKm * 1000)) });
      } else {
        const last = legs[legs.length - 1];
        if (last && last.type === "rail" && last.lineId === st.lineId) {
          last.stations.push(st.to);
          last.distKm += st.distKm;
        } else {
          legs.push({ type: "rail", lineId: st.lineId, stations: [st.from, st.to], distKm: st.distKm });
        }
      }
    }

    const railLegs = legs.filter((lg) => lg.type === "rail");
    const totalStops = railLegs.reduce((acc, lg) => acc + (lg.stations.length - 1), 0);
    const transfers = Math.max(0, railLegs.length - 1);
    const sig = railLegs.map((lg) => `${lg.lineId}:${lg.stations[0]}-${lg.stations[lg.stations.length - 1]}`).join("|");

    return {
      key: allowShink ? "fastest" : "local",
      sig,
      legs,
      totalStops,
      transfers,
      totalKm: Math.round(totalKm * 10) / 10,
      legPaths: [],
      bbox: [0, 0, 0, 0],
    };
  }

  function buildLegPath2D(leg) {
    const path = new Path2D();
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const expand = (x, y) => {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    };

    if (leg.type === "walk") {
      const a = state.railCompiledStations[leg.fromIdx];
      const b = state.railCompiledStations[leg.toIdx];
      if (a && b) {
        path.moveTo(a.x, a.y);
        path.lineTo(b.x, b.y);
        expand(a.x, a.y);
        expand(b.x, b.y);
      }
      return { path, bbox: [minX, minY, maxX, maxY] };
    }

    const line = state.railCompiledById.get(leg.lineId);
    const stns = leg.stations.map((si) => state.railCompiledStations[si]).filter(Boolean);
    if (stns.length < 2) return { path, bbox: [minX, minY, maxX, maxY] };

    // Try tracing actual rail geometry along line.projSegs between consecutive stations
    const findNearestOnSeg = (seg, x, y) => {
      let bestIdx = 0, bestD = Infinity;
      for (let j = 0; j < seg.length; j += 2) {
        const dx = seg[j] - x, dy = seg[j + 1] - y;
        const d = dx * dx + dy * dy;
        if (d < bestD) { bestD = d; bestIdx = j; }
      }
      return { idx: bestIdx, distSq: bestD };
    };

    for (let i = 0; i < stns.length - 1; i++) {
      const a = stns[i];
      const b = stns[i + 1];
      expand(a.x, a.y);
      expand(b.x, b.y);

      let traced = false;
      if (line && line.projSegs.length) {
        const abDistSq = (b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y);
        const snapTolSq = Math.max(9, abDistSq * 0.2);
        for (let sIdx = 0; sIdx < line.projSegs.length; sIdx++) {
          const seg = line.projSegs[sIdx];
          const na = findNearestOnSeg(seg, a.x, a.y);
          const nb = findNearestOnSeg(seg, b.x, b.y);
          if (na.distSq <= snapTolSq && nb.distSq <= snapTolSq && na.idx !== nb.idx) {
            const step = na.idx < nb.idx ? 2 : -2;
            path.moveTo(a.x, a.y);
            for (let j = na.idx; step > 0 ? j <= nb.idx : j >= nb.idx; j += step) {
              path.lineTo(seg[j], seg[j + 1]);
              expand(seg[j], seg[j + 1]);
            }
            path.lineTo(b.x, b.y);
            traced = true;
            break;
          }
        }
      }
      if (!traced) {
        path.moveTo(a.x, a.y);
        path.lineTo(b.x, b.y);
      }
    }

    return { path, bbox: [minX, minY, maxX, maxY] };
  }

  function rebuildActiveRoutePaths() {
    if (!state.routeVariants.length) return;
    for (const v of state.routeVariants) {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      v.legPaths = v.legs.map((lg) => {
        const res = buildLegPath2D(lg);
        if (Number.isFinite(res.bbox[0])) {
          if (res.bbox[0] < minX) minX = res.bbox[0];
          if (res.bbox[1] < minY) minY = res.bbox[1];
          if (res.bbox[2] > maxX) maxX = res.bbox[2];
          if (res.bbox[3] > maxY) maxY = res.bbox[3];
        }
        return res.path;
      });
      v.bbox = Number.isFinite(minX) ? [minX, minY, maxX, maxY] : [0, 0, stageWidth, stageHeight];
    }
  }

  function computeRailRoute(opts = { focus: true }) {
    state.routeVariants = [];
    state.routeActiveVariant = 0;
    state.routeExpandedLegs.clear();

    if (state.routeOriginIdx == null || state.routeDestIdx == null || state.routeOriginIdx === state.routeDestIdx) {
      if (state.railRouteMode) renderRailwayDrawer();
      scheduleRender();
      return;
    }

    const rFast = findRailRoute(state.routeOriginIdx, state.routeDestIdx, { allowShinkansen: true });
    const rLocal = findRailRoute(state.routeOriginIdx, state.routeDestIdx, { allowShinkansen: false });

    const variants = [];
    if (rFast) variants.push(rFast);
    if (rLocal && (!rFast || rLocal.sig !== rFast.sig)) variants.push(rLocal);

    state.routeVariants = variants;
    rebuildActiveRoutePaths();

    if (opts.focus && variants.length) {
      zoomToBbox(variants[0].bbox, { drawerOpen: true, padding: 54, duration: 380 });
    }
    if (state.railRouteMode) renderRailwayDrawer();
    scheduleRender();
  }

  function openRailRoutePlanner(opts = {}) {
    if (state.appMode !== "railway") return;
    state.railRouteMode = true;
    state.selectedRailLineId = null;
    state.selectedRailLineIds.clear();
    state.selectedRailStationIdx = null;
    state.mode = "japan";
    el.btnFavorites.classList.remove("active");
    if (el.btnGroups) el.btnGroups.classList.remove("active");
    if (el.btnRailRoute) el.btnRailRoute.classList.add("active");

    if (opts.originIdx !== undefined) state.routeOriginIdx = opts.originIdx;
    if (opts.destIdx !== undefined) state.routeDestIdx = opts.destIdx;

    openDrawer();
    if (state.routeOriginIdx != null && state.routeDestIdx != null) {
      computeRailRoute({ focus: true });
    } else {
      renderRailwayDrawer();
      scheduleRender();
    }
    updateBreadcrumb();
  }

  function clearRailRoute() {
    state.routeOriginIdx = null;
    state.routeDestIdx = null;
    state.routeVariants = [];
    state.routeActiveVariant = 0;
    state.routeExpandedLegs.clear();
    renderRailwayDrawer();
    scheduleRender();
  }

  function hasExtraRailFilters() {
    return (
      state.railRegionFilter !== "all" ||
      state.railSubTypeFilter !== "all" ||
      state.railOpFilter !== "all" ||
      state.railOnlyWithAtts ||
      Boolean((state.railFilterText || "").trim())
    );
  }

  function matchesSubType(l, subType) {
    if (subType === "all") return true;
    if (subType === "streetcar") return l.rc === "21";
    if (subType === "monorail") return l.rc === "14" || l.rc === "15" || l.rc === "22" || l.rc === "23";
    if (subType === "cable") return l.rc === "13";
    if (subType === "agt") return l.rc === "16" || l.rc === "24" || l.rc === "25" || l.rc === "17";
    return true;
  }

  function lineMatchesRailFilters(l, viewBbox = null) {
    if (state.activeRailCat !== "all" && l.cat !== state.activeRailCat) return false;
    if (!matchesSubType(l, state.railSubTypeFilter)) return false;
    if (state.railRegionFilter !== "all" && !l.regs.includes(state.railRegionFilter)) return false;
    if (state.railOpFilter !== "all" && l.op !== state.railOpFilter) return false;
    if (state.railOnlyWithAtts && !(l.nearAtts && l.nearAtts.length)) return false;
    const q = (state.railFilterText || "").trim().toLowerCase();
    if (q && !l.name.toLowerCase().includes(q) && !l.op.toLowerCase().includes(q)) return false;
    if (viewBbox) {
      const b = l.bbox;
      if (b[2] < viewBbox[0] || b[0] > viewBbox[2] || b[3] < viewBbox[1] || b[1] > viewBbox[3]) return false;
    }
    return true;
  }

  function renderRailwayFrame() {
    clearRenderedLabelBoxes();
    const { k, tx, ty } = state.cam;
    const hover = state.hoverTarget;
    const fast = state.interacting || Boolean(state.animId);

    // 1. Cached sea backdrop (zero per-frame gradient allocation!)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = bgGradRail || "#dce8f0";
    ctx.fillRect(0, 0, stageWidth, stageHeight);

    // 2. Map-space transform
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * tx, dpr * ty);
    ctx.lineJoin = "bevel";
    ctx.lineCap = "butt";

    if (!fast && k < 5.0 && state.graticulePath) {
      ctx.save();
      ctx.strokeStyle = "rgba(36, 71, 110, 0.06)";
      ctx.lineWidth = 0.8 / k;
      ctx.setLineDash([3 / k, 5 / k]);
      ctx.stroke(state.graticulePath);
      ctx.restore();
    }

    const viewMinX = -tx / k;
    const viewMinY = -ty / k;
    const viewMaxX = (stageWidth - tx) / k;
    const viewMaxY = (stageHeight - ty) / k;

    // 3. Soft cartographic land silhouette (frustum-culled + subtle hover tint when pointing at a prefecture!)
    const hoverRailPrefCode = hover && hover.type === "railPref" ? hover.code : null;
    for (let i = 0; i < state.prefItems.length; i++) {
      const item = state.prefItems[i];
      const b = item.bbox;
      if (b[2] < viewMinX || b[0] > viewMaxX || b[3] < viewMinY || b[1] > viewMaxY) continue;
      const isHovPref = item.code === hoverRailPrefCode;
      ctx.fillStyle = isHovPref ? "#efe7d6" : "#f5f2eb";
      ctx.strokeStyle = isHovPref ? "rgba(200, 75, 49, 0.58)" : "#d9d4c7";
      ctx.lineWidth = (isHovPref ? 1.4 : 0.85) / k;
      ctx.fill(item.path2d);
      ctx.stroke(item.path2d);
    }

    // 4. 60fps rendering of operating railways (respects Rails layer toggle!)
    const activeRoute = state.routeVariants[state.routeActiveVariant] || null;
    const selLines = state.showRailsLayer ? getActiveSelectedRailLines() : [];
    const hasLineSel = selLines.length > 0 || !!activeRoute;
    const activeCat = state.activeRailCat;
    const extraFilters = hasExtraRailFilters();
    const logK = Math.log2(Math.max(1, k));

    if (!state.showRailsLayer) {
      // User toggled Rails layer OFF — skip background tracks cleanly!
    } else if (k < 2.2 && !extraFilters) {
      for (let i = 0; i < state.railBatches.length; i++) {
        const b = state.railBatches[i];
        const isCatMatch = activeCat === "all" || b.cat === activeCat;
        const isShink = b.cat === "shinkansen";
        if (!isCatMatch && fast) continue;

        let alpha = 0.88;
        if (!isCatMatch) alpha = 0.07;
        else if (hasLineSel) alpha = isShink ? 0.24 : 0.14;
        else if (!isShink) alpha = b.cat === "jr" ? 0.56 : 0.42;

        const basePx = isShink
          ? Math.min(4.6, 2.4 + logK * 0.65)
          : (b.cat === "subway" || b.cat === "tram")
            ? Math.min(3.2, 1.15 + logK * 0.45)
            : Math.min(2.8, 1.1 + logK * 0.4);

        ctx.globalAlpha = alpha;
        if (!fast && isShink && isCatMatch && !hasLineSel) {
          ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
          ctx.lineWidth = (basePx + 2.0) / k;
          ctx.stroke(b.path2d);
        }
        ctx.strokeStyle = b.col;
        ctx.lineWidth = basePx / k;
        ctx.stroke(b.path2d);

        if (!fast && isShink && isCatMatch && !hasLineSel) {
          ctx.save();
          ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
          ctx.lineWidth = Math.max(0.9, basePx * 0.34) / k;
          ctx.setLineDash([7 / k, 7 / k]);
          ctx.stroke(b.path2d);
          ctx.restore();
        }
      }
    } else {
      // Frustum-culled & filter-aware rendering (also used when Region/Operator/SubType filters are active!)
      for (let i = state.railCompiledLines.length - 1; i >= 0; i--) {
        const l = state.railCompiledLines[i];
        const b = l.bbox;
        if (b[2] < viewMinX || b[0] > viewMaxX || b[3] < viewMinY || b[1] > viewMaxY) continue;
        const isMatch = lineMatchesRailFilters(l);
        if (!isMatch && fast) continue;

        const isShink = l.cat === "shinkansen";
        let alpha = 0.9;
        if (!isMatch) alpha = 0.07;
        else if (hasLineSel) alpha = isShink ? 0.24 : 0.14;

        const basePx = isShink
          ? Math.min(4.6, 2.4 + logK * 0.65)
          : (l.cat === "subway" || l.cat === "tram")
            ? Math.min(3.2, 1.15 + logK * 0.45)
            : Math.min(2.8, 1.1 + logK * 0.4);

        ctx.globalAlpha = alpha;
        ctx.strokeStyle = l.col;
        ctx.lineWidth = (isMatch && extraFilters ? basePx * 1.18 : basePx) / k;
        ctx.stroke(l.path2d);
      }
    }
    ctx.globalAlpha = 1;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    // 5. Hovered rail line highlight
    if (state.showRailsLayer && hover && hover.type === "railLine" && !state.selectedRailLineIds.has(hover.id)) {
      const hl = state.railCompiledById.get(hover.id);
      if (hl) {
        ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
        ctx.lineWidth = 6.2 / k;
        ctx.stroke(hl.path2d);
        ctx.strokeStyle = hl.col;
        ctx.lineWidth = 3.6 / k;
        ctx.stroke(hl.path2d);
      }
    }

    // 6. Selected rail line(s) luminous highlight (supports Ctrl multi-line selection!)
    if (selLines.length && !activeRoute) {
      for (let li = 0; li < selLines.length; li++) {
        const sl = selLines[li];
        ctx.strokeStyle = "rgba(255, 255, 255, 0.98)";
        ctx.lineWidth = 7.4 / k;
        ctx.stroke(sl.path2d);
        ctx.strokeStyle = sl.col;
        ctx.lineWidth = 4.4 / k;
        ctx.stroke(sl.path2d);
        if (sl.cat === "shinkansen" && !fast && k < 24) {
          ctx.save();
          ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
          ctx.lineWidth = 1.4 / k;
          ctx.setLineDash([8 / k, 8 / k]);
          ctx.stroke(sl.path2d);
          ctx.restore();
        }
      }
    }

    if (state.showRailsLayer && activeRoute) {
      for (let i = 0; i < activeRoute.legs.length; i++) {
        const lg = activeRoute.legs[i];
        const p2d = activeRoute.legPaths[i];
        if (!p2d) continue;
        if (lg.type === "walk") {
          ctx.save();
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 6 / k;
          ctx.stroke(p2d);
          ctx.strokeStyle = "#d35400";
          ctx.lineWidth = 2.6 / k;
          if (!fast && k < 24) ctx.setLineDash([5 / k, 5 / k]);
          ctx.stroke(p2d);
          ctx.restore();
        } else {
          const line = state.railCompiledById.get(lg.lineId);
          const col = (line && line.col) || "#0052a5";
          ctx.strokeStyle = "rgba(255, 255, 255, 0.98)";
          ctx.lineWidth = 8.4 / k;
          ctx.stroke(p2d);
          ctx.strokeStyle = col;
          ctx.lineWidth = 4.8 / k;
          ctx.stroke(p2d);
          if (line && line.cat === "shinkansen" && !fast && k < 24) {
            ctx.save();
            ctx.strokeStyle = "rgba(255, 255, 255, 0.86)";
            ctx.lineWidth = 1.5 / k;
            ctx.setLineDash([8 / k, 8 / k]);
            ctx.stroke(p2d);
            ctx.restore();
          }
        }
      }
    }

    // 7. Screen-space crisp labels, stations & Okinawa inset
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const mapFont = CANVAS_FONT_MAP[getActiveFontTheme()];
    const fScale = getActiveFontScale();

    // Soft prefecture labels for geographic context when zoomed out (skipped while actively dragging!)
    if (!fast && k < 3.6) {
      const pFontPx = Math.min(12.5, Math.max(9.5, 10.5 * Math.pow(k, 0.2))) * fScale;
      ctx.font = `700 ${pFontPx}px ${mapFont}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.globalAlpha = Math.max(0.18, 0.44 - (k - 1) * 0.08);
      for (let i = 0; i < state.prefItems.length; i++) {
        const item = state.prefItems[i];
        if (item.code === "47") continue;
        const sx = item.labelPos[0] * k + tx;
        const sy = item.labelPos[1] * k + ty;
        if (sx < -40 || sx > stageWidth + 40 || sy < 50 || sy > stageHeight + 30) continue;
        const lbl = prefShortName(item.meta);
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
        ctx.strokeText(lbl, sx, sy);
        ctx.fillStyle = "#3a4f66";
        ctx.fillText(lbl, sx, sy);
      }
      ctx.globalAlpha = 1;
    }

    // Screen-space collision grid + hard label cap for silky 60fps
    const occupied = new Set();
    let labelCount = 0;
    const MAX_LABELS = 26;
    const tryLabel = (text, sx, sy, color, isBold, force = false, hitObj = null, hovT = 0) => {
      if (!force && (fast || labelCount >= MAX_LABELS)) return;
      const gx = Math.floor(sx / 72);
      const gy = Math.floor(sy / 20);
      const key = `${gx},${gy}`;
      if (!force && occupied.has(key)) return;
      occupied.add(key);
      occupied.add(`${gx + 1},${gy}`);
      labelCount++;
      const px = Math.round((isBold ? 11.2 : 10) * fScale * 10) / 10;
      drawAnimatedLabel(
        text,
        sx + 7 + 2.5 * hovT,
        sy,
        "left",
        `${isBold ? 700 : 600} ${px}px ${mapFont}`,
        px,
        color,
        "rgba(255, 255, 255, 0.96)",
        3,
        hovT,
        hitObj
      );
    };

    // Spatial-grid viewport station rendering (ONLY visits visible grid cells!)
    if (state.showRailsLayer && k >= 5.0 && state.railStationGrid) {
      const showAllStns = k >= 10.5;
      const catBitMap = { shinkansen: 1, jr: 2, subway: 4, private: 8, tram: 16 };
      const reqBit = activeCat === "all" ? 0 : (catBitMap[activeCat] || 0);
      const gx0 = Math.floor(viewMinX / RAIL_STN_CELL);
      const gx1 = Math.floor(viewMaxX / RAIL_STN_CELL);
      const gy0 = Math.floor(viewMinY / RAIL_STN_CELL);
      const gy1 = Math.floor(viewMaxY / RAIL_STN_CELL);

      for (let gx = gx0; gx <= gx1; gx++) {
        for (let gy = gy0; gy <= gy1; gy++) {
          const bucket = state.railStationGrid.get(`${gx},${gy}`);
          if (!bucket) continue;
          for (let i = 0; i < bucket.length; i++) {
            const s = bucket[i];
            const isHub = s.lines.length >= 2;
            if (!showAllStns && !isHub) continue;
            if (s.x < viewMinX || s.x > viewMaxX || s.y < viewMinY || s.y > viewMaxY) continue;
            if (reqBit && !(s.catMask & reqBit)) continue;

            const sx = s.x * k + tx;
            const sy = s.y * k + ty;
            ctx.beginPath();
            ctx.arc(sx, sy, isHub ? 3.8 : 2.5, 0, Math.PI * 2);
            ctx.fillStyle = "#ffffff";
            ctx.fill();
            ctx.lineWidth = isHub ? 1.8 : 1.2;
            ctx.strokeStyle = isHub ? "#1b2d42" : "#5b6d82";
            ctx.stroke();

            if (!fast && (isHub || k >= 14) && getStationHoverT("railStation", s.idx) <= 0.01) {
              tryLabel(s.name, sx, sy, isHub ? "#1b2d42" : "#44566a", isHub, false, { type: "railStation", idx: s.idx, code: `s-${s.idx}` });
            }
          }
        }
      }
    }

    // Always draw ALL station dots & labels for all selected rail line(s)!
    if (selLines.length && !activeRoute) {
      for (let li = 0; li < selLines.length; li++) {
        const sl = selLines[li];
        const stnIds = sl.stns;
        const step = stnIds.length > 25 && k < 4 ? Math.ceil(stnIds.length / 14) : 1;
        for (let i = 0; i < stnIds.length; i++) {
          const s = state.railCompiledStations[stnIds[i]];
          if (!s) continue;
          const sx = s.x * k + tx;
          const sy = s.y * k + ty;
          if (sx < -20 || sx > stageWidth + 20 || sy < 40 || sy > stageHeight + 20) continue;
          const isHub = s.lines.length >= 2;
          const isSelStn = state.selectedRailStationIdx === s.idx;
          const isBatchStn = state.batchSelectedStations.has(s.key);

          ctx.beginPath();
          ctx.arc(sx, sy, (isSelStn || isBatchStn) ? 6.5 : (isHub ? 4.8 : 3.6), 0, Math.PI * 2);
          ctx.fillStyle = isBatchStn ? "#1d7a65" : (isSelStn ? "#c84b31" : "#ffffff");
          ctx.fill();
          ctx.lineWidth = (isSelStn || isBatchStn) ? 2.4 : 2.0;
          ctx.strokeStyle = (isSelStn || isBatchStn) ? "#ffffff" : sl.col;
          ctx.stroke();

          if ((isSelStn || isBatchStn || i === 0 || i === stnIds.length - 1 || i % step === 0 || k >= 6) && getStationHoverT("railStation", s.idx) <= 0.01) {
            tryLabel(s.name, sx, sy, isBatchStn ? "#1d7a65" : (isSelStn ? "#c84b31" : "#1b2d42"), true, false, { type: "railStation", idx: s.idx, code: `s-${s.idx}` });
          }
        }
      }
    }

    // Draw Planned Route station dots & bold Origin / Transfer / Destination badges!
    if (state.showRailsLayer && activeRoute) {
      // Intermediate dots first
      for (let i = 0; i < activeRoute.legs.length; i++) {
        const lg = activeRoute.legs[i];
        if (lg.type !== "rail") continue;
        const line = state.railCompiledById.get(lg.lineId);
        const col = (line && line.col) || "#0052a5";
        for (let j = 1; j < lg.stations.length - 1; j++) {
          const s = state.railCompiledStations[lg.stations[j]];
          if (!s) continue;
          const sx = s.x * k + tx;
          const sy = s.y * k + ty;
          if (sx < -20 || sx > stageWidth + 20 || sy < 40 || sy > stageHeight + 20) continue;
          ctx.beginPath();
          ctx.arc(sx, sy, 3.6, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.fill();
          ctx.lineWidth = 1.8;
          ctx.strokeStyle = col;
          ctx.stroke();
          if (k >= 8) tryLabel(s.name, sx, sy, "#2c3e50", false, false, { type: "railStation", idx: s.idx, code: `s-${s.idx}` });
        }
      }

      const drawRoutePin = (stnIdx, badgeText, fillCol) => {
        const s = state.railCompiledStations[stnIdx];
        if (!s) return;
        const sx = s.x * k + tx;
        const sy = s.y * k + ty;
        ctx.beginPath();
        ctx.arc(sx, sy, 13.5, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(sx, sy, 10.5, 0, Math.PI * 2);
        ctx.fillStyle = fillCol;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#ffffff";
        ctx.stroke();
        ctx.font = `800 10.5px ${mapFont}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#ffffff";
        ctx.fillText(badgeText, sx, sy + 0.5);

        const lblPx = Math.round(12 * fScale * 10) / 10;
        ctx.font = `700 ${lblPx}px ${mapFont}`;
        ctx.textAlign = "left";
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.98)";
        ctx.strokeText(s.name, sx + 14, sy);
        ctx.fillStyle = fillCol;
        ctx.fillText(s.name, sx + 14, sy);
        registerLabelHitBox(s.name, sx + 14, sy, "left", lblPx, { type: "railStation", idx: s.idx, code: `s-${s.idx}` });
      };

      // Transfer markers (between rail legs)
      const railLegs = activeRoute.legs.filter((lg) => lg.type === "rail");
      for (let i = 0; i < railLegs.length - 1; i++) {
        const xferIdx = railLegs[i].stations[railLegs[i].stations.length - 1];
        drawRoutePin(xferIdx, t("rail.pinTransfer"), "#24476e");
      }
      if (state.routeOriginIdx != null) drawRoutePin(state.routeOriginIdx, t("rail.pinOrigin"), "#1e8449");
      if (state.routeDestIdx != null) drawRoutePin(state.routeDestIdx, t("rail.pinDest"), "#c84b31");
    } else if (state.railRouteMode) {
      // Show single selected Origin or Destination pin while user is picking the 2nd station
      const drawSinglePin = (stnIdx, badgeText, fillCol) => {
        const s = state.railCompiledStations[stnIdx];
        if (!s) return;
        const sx = s.x * k + tx;
        const sy = s.y * k + ty;
        ctx.beginPath();
        ctx.arc(sx, sy, 11, 0, Math.PI * 2);
        ctx.fillStyle = fillCol;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#ffffff";
        ctx.stroke();
        ctx.font = `800 10.5px ${mapFont}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#ffffff";
        ctx.fillText(badgeText, sx, sy + 0.5);
        tryLabel(s.name, sx + 6, sy, fillCol, true, false, { type: "railStation", idx: s.idx, code: `s-${s.idx}` });
      };
      if (state.routeOriginIdx != null) drawSinglePin(state.routeOriginIdx, t("rail.pinOrigin"), "#1e8449");
      if (state.routeDestIdx != null) drawSinglePin(state.routeDestIdx, t("rail.pinDest"), "#c84b31");
    }

    // Smoothly animated hovered station dot + soft ripple halo drawn cleanly ON TOP in Railway Mode!
    if (state.showRailsLayer && state.stnHoverScales.size > 0) {
      for (const [hKey, hovT] of state.stnHoverScales.entries()) {
        if (!hKey.startsWith("railStation:") || hovT <= 0.01) continue;
        const stnIdx = Number(hKey.slice(12));
        const s = state.railCompiledStations[stnIdx];
        if (!s) continue;
        const sx = s.x * k + tx;
        const sy = s.y * k + ty;
        if (sx < -24 || sx > stageWidth + 24 || sy < 40 || sy > stageHeight + 24) continue;
        const isSelStn = state.selectedRailStationIdx === s.idx;
        const isBatchStn = state.batchSelectedStations.has(s.key);
        const isHub = s.lines.length >= 2;
        const baseR = isSelStn ? 6.5 : (isHub ? 4.4 : 3.2);
        const drawR = baseR + 3.4 * hovT;
        const accentCol = isBatchStn ? "#1d7a65" : (isSelStn ? "#c84b31" : "#0052a5");

        ctx.beginPath();
        ctx.arc(sx, sy, drawR + 6.5 * hovT, 0, Math.PI * 2);
        ctx.fillStyle = isBatchStn
          ? `rgba(29, 122, 101, ${(0.26 * hovT).toFixed(3)})`
          : isSelStn
            ? `rgba(200, 75, 49, ${(0.26 * hovT).toFixed(3)})`
            : `rgba(0, 82, 165, ${(0.25 * hovT).toFixed(3)})`;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(sx, sy, drawR, 0, Math.PI * 2);
        ctx.fillStyle = accentCol;
        ctx.fill();
        ctx.lineWidth = 2.3;
        ctx.strokeStyle = "#ffffff";
        ctx.stroke();

        tryLabel(s.name, sx + 2 * hovT, sy, accentCol, true, true, { type: "railStation", idx: s.idx, code: `s-${s.idx}` }, hovT);
      }
    }

    // Selected station highlight ring (even if no line selected)
    if (state.showRailsLayer && state.selectedRailStationIdx != null && !activeRoute) {
      const s = state.railCompiledStations[state.selectedRailStationIdx];
      if (s) {
        const sx = s.x * k + tx;
        const sy = s.y * k + ty;
        ctx.beginPath();
        ctx.arc(sx, sy, 12, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(200, 75, 49, 0.22)";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(sx, sy, 6.5, 0, Math.PI * 2);
        ctx.fillStyle = "#c84b31";
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = "#ffffff";
        ctx.stroke();
        if (getStationHoverT("railStation", s.idx) <= 0.01) {
          tryLabel(s.name, sx, sy, "#c84b31", true, false, { type: "railStation", idx: s.idx, code: `s-${s.idx}` });
        }
      }
    }

    // Contextual Nearby Attractions GPS Pins in Railway Mode (when Line / Operator / Station / Route is selected!)
    if (state.showSpotsLayer) {
      drawRailwayNearbySpots(k, tx, ty, hover);
    }

    // Commercial Passenger Airports Layer in Railway Mode too!
    if (state.showAirportsLayer) {
      drawAirportsLayer(k, tx, ty, fast);
    }

    // Okinawa Inset Box in nationwide zoom
    if (k < 2.2) {
      drawOkinawaInset(hover && hover.type === "railOkinawa", true);
    }

    // Freehand Lasso Region Overlay in Railway Mode too!
    if (state.lassoDrawing || state.lassoPath2d) {
      drawLassoOverlay(k, tx, ty, hover);
    }
  }

  function getContextualRailwaySpots() {
    const activeRoute = state.routeVariants[state.routeActiveVariant] || null;
    const routeKey = activeRoute ? `${state.routeOriginIdx}:${state.routeDestIdx}:${state.routeActiveVariant}:${activeRoute.key || ""}` : "";
    const lineKey = state.selectedRailLineIds.size ? Array.from(state.selectedRailLineIds).sort((a, b) => a - b).join(",") : "";
    const curLang = i18n() ? i18n().getLang() : "zh-TW";
    const cacheKey = `${state.attCacheVer}|${curLang}|${state.railLoaded ? 1 : 0}|${routeKey}|${state.selectedRailStationIdx ?? ""}|${lineKey}|${state.railOpFilter}`;
    if (state.railSpotsCache && state.railSpotsCache.key === cacheKey) {
      return state.railSpotsCache.spots;
    }

    const attById = getAttractionByIdMap();
    const picked = new Map();

    const addById = (aid) => {
      if (picked.has(aid)) return;
      const a = attById.get(aid);
      if (!a || typeof a.lon !== "number" || typeof a.lat !== "number") return;
      const [x, y] = project(a.lon, a.lat);
      picked.set(aid, { id: a.id, att: a, x, y, label: shortenAttractionLabel(attrName(a)) });
    };

    if (activeRoute) {
      for (const lg of activeRoute.legs) {
        if (lg.type !== "rail") continue;
        const l = state.railCompiledById.get(lg.lineId);
        if (l && l.nearAtts) l.nearAtts.forEach(addById);
      }
    } else if (state.selectedRailStationIdx != null) {
      const rawStn = state.rawRailStations[state.selectedRailStationIdx];
      if (rawStn) {
        const sLon = rawStn[1], sLat = rawStn[2];
        const all = allAttractions();
        for (let i = 0; i < all.length; i++) {
          const a = all[i];
          if (typeof a.lat !== "number" || typeof a.lon !== "number") continue;
          if (Math.abs(a.lat - sLat) > 0.05 || Math.abs(a.lon - sLon) > 0.06) continue;
          if (haversineKm(sLon, sLat, a.lon, a.lat) <= 4.0) addById(a.id);
        }
      }
    } else if (state.selectedRailLineIds.size > 0) {
      for (const lid of state.selectedRailLineIds) {
        const l = state.railCompiledById.get(lid);
        if (l && l.nearAtts) l.nearAtts.forEach(addById);
      }
    } else if (state.railOpFilter !== "all") {
      for (let i = 0; i < state.railCompiledLines.length; i++) {
        const l = state.railCompiledLines[i];
        if (l.op === state.railOpFilter && l.nearAtts) {
          l.nearAtts.forEach(addById);
        }
      }
    }

    const spots = Array.from(picked.values());
    state.railSpotsCache = { key: cacheKey, spots };
    return spots;
  }

  function drawRailwayNearbySpots(k, tx, ty, hover) {
    const spots = getContextualRailwaySpots();
    if (!spots.length) return;
    const mapFont = CANVAS_FONT_MAP[getActiveFontTheme()];
    const fScale = getActiveFontScale();
    const lblPx = Math.round(10.8 * fScale * 10) / 10;
    const occupied = new Set();

    for (let i = 0; i < spots.length; i++) {
      const sp = spots[i];
      const sx = sp.x * k + tx;
      const sy = sp.y * k + ty;
      if (sx < -24 || sx > stageWidth + 24 || sy < 40 || sy > stageHeight + 24) continue;
      const hovT = getStationHoverT("railSpot", sp.id);
      const isHov = hovT > 0.02;
      const isBatch = state.batchSelectedSpots.has(sp.id);

      ctx.beginPath();
      ctx.arc(sx, sy, (isBatch ? 12 : 9.5) + 3.2 * hovT, 0, Math.PI * 2);
      ctx.fillStyle = isBatch ? "rgba(29, 122, 101, 0.28)" : `rgba(200, 75, 49, ${(0.22 + 0.10 * hovT).toFixed(3)})`;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(sx, sy, (isBatch ? 7.6 : 6.2) + 1.8 * hovT, 0, Math.PI * 2);
      ctx.fillStyle = isBatch ? "#1d7a65" : (hovT > 0.35 ? "#ad3a23" : "#c84b31");
      ctx.fill();
      ctx.lineWidth = 1.9;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(sx, sy, 2.1 + 0.4 * hovT, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();

      if (!state.interacting || isHov) {
        const gx = Math.floor(sx / 74);
        const gy = Math.floor((sy + 15) / 18);
        const key = `${gx},${gy}`;
        if (isHov || !occupied.has(key)) {
          occupied.add(key);
          drawAnimatedLabel(
            sp.label,
            sx,
            sy + 15.5 + 1.8 * hovT,
            "center",
            `700 ${lblPx}px ${mapFont}`,
            lblPx,
            isBatch ? "#1d7a65" : "#a93226",
            "rgba(255, 255, 255, 0.96)",
            3.2,
            hovT,
            { type: "railSpot", code: sp.id, spot: sp }
          );
        }
      }
    }
  }

  function distToSegmentSq(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return (px - ax) * (px - ax) + (py - ay) * (py - ay);
    let u = ((px - ax) * dx + (py - ay) * dy) / lenSq;
    if (u < 0) u = 0;
    else if (u > 1) u = 1;
    const cx = ax + u * dx;
    const cy = ay + u * dy;
    return (px - cx) * (px - cx) + (py - cy) * (py - cy);
  }

  function hitTestRailway(sx, sy) {
    const { k, tx, ty } = state.cam;

    // 1. Okinawa Inset box when zoomed out
    if (k < 2.2) {
      const box = getInsetBox();
      if (sx >= box.x && sx <= box.x + box.w && sy >= box.y && sy <= box.y + box.h) {
        return { type: "railOkinawa", code: "47" };
      }
    }

    // 1a. Commercial Passenger Airports in Railway Mode
    const apHitRail = hitTestAirports(sx, sy);
    if (apHitRail) return apHitRail;

    // 1b. Contextual Nearby Attractions GPS Pins in Railway Mode (clickable to open Detail Page!)
    if (state.showSpotsLayer) {
      const spots = getContextualRailwaySpots();
      const spotHitR = isMobileViewport() ? 18 : 13;
      for (let i = spots.length - 1; i >= 0; i--) {
        const sp = spots[i];
        const dx = sx - (sp.x * k + tx);
        const dy = sy - (sp.y * k + ty);
        if (dx * dx + dy * dy <= spotHitR * spotHitR) {
          return { type: "railSpot", code: sp.id, spot: sp };
        }
      }
    }

    const mx = (sx - tx) / k;
    const my = (sy - ty) / k;

    if (state.showRailsLayer) {
      // 2. Check stations on selected line first, then visible hubs/stations when zoomed in
      const stnHitR = (isMobileViewport() ? 16 : 12) / k;
      const stnHitRSq = stnHitR * stnHitR;

      if (state.selectedRailLineIds.size > 0) {
        let bestIdx = -1, bestD = stnHitRSq;
        for (const lid of state.selectedRailLineIds) {
          const sl = state.railCompiledById.get(lid);
          if (!sl) continue;
          for (let i = 0; i < sl.stns.length; i++) {
            const s = state.railCompiledStations[sl.stns[i]];
            if (!s) continue;
            const d = (mx - s.x) * (mx - s.x) + (my - s.y) * (my - s.y);
            if (d < bestD) { bestD = d; bestIdx = s.idx; }
          }
        }
        if (bestIdx !== -1) return { type: "railStation", idx: bestIdx, code: `s-${bestIdx}` };
      }

      if (k >= 5.0 && state.railStationGrid) {
        const showAllStns = k >= 10.5;
        const cgx = Math.floor(mx / RAIL_STN_CELL);
        const cgy = Math.floor(my / RAIL_STN_CELL);
        const rCells = Math.ceil(stnHitR / RAIL_STN_CELL);
        let bestIdx = -1, bestD = stnHitRSq;
        for (let dx = -rCells; dx <= rCells; dx++) {
          for (let dy = -rCells; dy <= rCells; dy++) {
            const bucket = state.railStationGrid.get(`${cgx + dx},${cgy + dy}`);
            if (!bucket) continue;
            for (let i = 0; i < bucket.length; i++) {
              const s = bucket[i];
              if (!showAllStns && s.lines.length < 2) continue;
              const d = (mx - s.x) * (mx - s.x) + (my - s.y) * (my - s.y);
              if (d < bestD) { bestD = d; bestIdx = s.idx; }
            }
          }
        }
        if (bestIdx !== -1) return { type: "railStation", idx: bestIdx, code: `s-${bestIdx}` };
      }

      // 2b. Check rendered station / nearby-spot / airport text labels before falling back to track lines!
      const railLblHit = hitTestRenderedLabels(sx, sy);
      if (railLblHit) return railLblHit;

      // 3. O(1) Spatial-Grid Rail Line Hit-Testing (checks ~5 local lines instead of 607!)
      const tol = (isMobileViewport() ? 13 : 9) / k;
      const tolSq = tol * tol;
      let bestLine = null;
      let bestScore = Infinity;

      const candidates = state.railLineGrid
        ? state.railLineGrid.get(`${Math.floor(mx / RAIL_LINE_CELL)},${Math.floor(my / RAIL_LINE_CELL)}`) || []
        : state.railCompiledLines;

      for (let i = 0; i < candidates.length; i++) {
        const l = candidates[i];
        if (state.activeRailCat !== "all" && l.cat !== state.activeRailCat) continue;
        const b = l.bbox;
        if (mx < b[0] - tol || mx > b[2] + tol || my < b[1] - tol || my > b[3] + tol) continue;

        let minD = tolSq;
        for (let sIdx = 0; sIdx < l.projSegs.length; sIdx++) {
          const pts = l.projSegs[sIdx];
          for (let j = 0; j < pts.length - 2; j += 2) {
            const d = distToSegmentSq(mx, my, pts[j], pts[j + 1], pts[j + 2], pts[j + 3]);
            if (d < minD) minD = d;
          }
        }
        if (minD < tolSq) {
          const prioBoost = (RAIL_CAT_PRIORITY[l.cat] || 0) * (tolSq * 0.06);
          const score = minD - prioBoost;
          if (score < bestScore) {
            bestScore = score;
            bestLine = l;
          }
        }
      }

      if (bestLine) return { type: "railLine", id: bestLine.id, code: `l-${bestLine.id}` };
    } else {
      const railLblHitOff = hitTestRenderedLabels(sx, sy);
      if (railLblHitOff) return railLblHitOff;
    }

    // 4. Open Administrative Region (Prefecture) click in Railway Mode -> Quick switch to Regions Mode!
    //    (Skipped while actively picking stations in Rail Route Planner so stray land taps don't interrupt routing.)
    if (!state.railRouteMode) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      for (let i = state.prefItems.length - 1; i >= 0; i--) {
        const item = state.prefItems[i];
        if (pointInBbox(mx, my, item.bbox) && ctx.isPointInPath(item.path2d, mx, my)) {
          return { type: "railPref", code: item.code, pref: item, mx, my };
        }
      }
    }

    return null;
  }

  function selectRailLine(lineId, opts = { focus: true, multi: false }) {
    const l = state.railCompiledById.get(lineId);
    if (!l) return;
    state.railRouteMode = false;
    if (el.btnRailRoute) el.btnRailRoute.classList.remove("active");

    if (opts.multi) {
      if (state.selectedRailLineIds.has(lineId)) {
        state.selectedRailLineIds.delete(lineId);
      } else {
        state.selectedRailLineIds.add(lineId);
      }
      const rem = Array.from(state.selectedRailLineIds);
      state.selectedRailLineId = rem.length ? rem[rem.length - 1] : null;
    } else {
      state.selectedRailLineIds.clear();
      state.selectedRailLineIds.add(lineId);
      state.selectedRailLineId = lineId;
    }

    state.selectedRailStationIdx = null;
    state.selectedAirportIata = null;
    state.railDrawerTab = "stations";
    state.mode = "japan";
    el.btnFavorites.classList.remove("active");
    if (el.btnGroups) el.btnGroups.classList.remove("active");

    openDrawer();
    const selLines = getActiveSelectedRailLines();
    if (opts.focus !== false && selLines.length) {
      zoomToBbox(
        selLines.length === 1 ? selLines[0].bbox : unionBboxes(selLines.map((item) => item.bbox)),
        { drawerOpen: true, padding: 48, duration: 360 }
      );
    }
    updateBreadcrumb();
    updateRailHintText();
    renderRailwayDrawer();
    scheduleRender();
  }

  function selectRailStation(stnIdx, opts = { pan: true }) {
    const s = state.railCompiledStations[stnIdx];
    if (!s) return;

    // Smart 2-tap map station picking when Route Planner is open!
    if (state.railRouteMode && (state.routeOriginIdx == null || state.routeDestIdx == null)) {
      if (state.routeOriginIdx == null) {
        state.routeOriginIdx = stnIdx;
      } else if (state.routeDestIdx == null && stnIdx !== state.routeOriginIdx) {
        state.routeDestIdx = stnIdx;
      }
      if (state.routeOriginIdx != null && state.routeDestIdx != null) {
        computeRailRoute({ focus: true });
      } else {
        renderRailwayDrawer();
        scheduleRender();
      }
      return;
    }

    state.railRouteMode = false;
    if (el.btnRailRoute) el.btnRailRoute.classList.remove("active");
    state.selectedRailStationIdx = stnIdx;
    state.selectedAirportIata = null;
    state.mode = "japan";
    el.btnFavorites.classList.remove("active");
    if (el.btnGroups) el.btnGroups.classList.remove("active");

    if (opts.pan) {
      const targetK = Math.max(state.cam.k, 14);
      const insets = getViewportInsets(true);
      const centerX = (stageWidth - insets.right) / 2;
      const centerY = insets.top + (stageHeight - insets.top - insets.bottom) / 2;
      animateCameraTo(targetK, centerX - targetK * s.x, centerY - targetK * s.y, 320);
    }

    openDrawer();
    updateBreadcrumb();
    renderRailwayDrawer();
    scheduleRender();
  }

  function setRailCategoryFilter(cat) {
    state.activeRailCat = cat;
    if (cat !== "tram" && cat !== "all") {
      state.railSubTypeFilter = "all";
    }
    state.railListLimit = 40;
    document.querySelectorAll(".rail-chip").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.railCat === cat);
    });
    if (state.selectedRailLineIds.size > 0 && cat !== "all") {
      for (const lid of Array.from(state.selectedRailLineIds)) {
        const l = state.railCompiledById.get(lid);
        if (l && l.cat !== cat) state.selectedRailLineIds.delete(lid);
      }
      const rem = Array.from(state.selectedRailLineIds);
      state.selectedRailLineId = rem.length ? rem[rem.length - 1] : null;
      if (!rem.length) state.selectedRailStationIdx = null;
    }
    if (state.appMode === "railway" && !el.drawer.classList.contains("closed") && state.mode !== "favorites" && state.mode !== "groups") {
      renderRailwayDrawer();
    }
    updateBreadcrumb();
    scheduleRender();
  }

  function resetAllRailFilters() {
    state.activeRailCat = "all";
    state.railRegionFilter = "all";
    state.railSubTypeFilter = "all";
    state.railOpFilter = "all";
    state.railOnlyWithAtts = false;
    state.railOnlyInView = false;
    state.railSortBy = "default";
    state.railFilterText = "";
    state.railListLimit = 40;
    document.querySelectorAll(".rail-chip").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.railCat === "all");
    });
    renderRailwayDrawer();
    scheduleRender();
  }

  function renderRailRouteDrawer() {
    const originStn = state.routeOriginIdx != null ? state.railCompiledStations[state.routeOriginIdx] : null;
    const destStn = state.routeDestIdx != null ? state.railCompiledStations[state.routeDestIdx] : null;
    const activeRoute = state.routeVariants[state.routeActiveVariant] || null;

    el.drawerKicker.textContent = t("rail.routeBtn");
    el.drawerTitle.textContent = t("rail.routeTitle");
    el.drawerSubtitle.textContent = t("rail.routeSubtitle");

    let resultHtml = "";
    if (originStn && destStn) {
      if (state.routeOriginIdx === state.routeDestIdx) {
        resultHtml = `<div class="guide-card"><div class="guide-icon">🚉</div><p>${escapeHtml(t("rail.sameStation"))}</p></div>`;
      } else if (!state.routeVariants.length) {
        resultHtml = `<div class="guide-card"><div class="guide-icon">🗺️</div><p>${escapeHtml(t("rail.noRouteFound", { from: originStn.name, to: destStn.name }))}</p></div>`;
      } else if (activeRoute) {
        const variantTabs = state.routeVariants.length > 1
          ? `
            <div class="route-variant-tabs">
              ${state.routeVariants.map((v, idx) => `
                <button type="button" class="route-variant-btn${idx === state.routeActiveVariant ? " active" : ""}" data-route-var="${idx}">
                  <div class="route-variant-title">${escapeHtml(v.key === "fastest" ? t("rail.optFastest") : t("rail.optNoShinkansen"))}</div>
                  <div class="route-variant-meta">${escapeHtml(v.transfers === 0 ? t("rail.summaryDirect") : t("rail.summaryTransfers", { n: v.transfers }))} · ${escapeHtml(t("rail.summaryStops", { n: v.totalStops }))}</div>
                </button>
              `).join("")}
            </div>
          `
          : "";

        const summaryHtml = `
          <div class="route-summary-bar">
            <span class="route-summary-pill">${escapeHtml(activeRoute.transfers === 0 ? t("rail.summaryDirect") : t("rail.summaryTransfers", { n: activeRoute.transfers }))}</span>
            <span class="route-summary-pill">${escapeHtml(t("rail.summaryStops", { n: activeRoute.totalStops }))}</span>
            <span class="route-summary-pill">${escapeHtml(t("rail.summaryDist", { km: activeRoute.totalKm }))}</span>
          </div>
        `;

        const legsHtml = activeRoute.legs.map((lg, idx) => {
          if (lg.type === "walk") {
            const toStn = state.railCompiledStations[lg.toIdx];
            return `
              <div class="route-walk-card">
                <span>🚶</span>
                <span>${escapeHtml(t("rail.walkTransfer", { name: toStn ? toStn.name : "", m: lg.distM }))}</span>
              </div>
            `;
          }
          const line = state.railCompiledById.get(lg.lineId);
          const col = (line && line.col) || "#0052a5";
          const fromStn = state.railCompiledStations[lg.stations[0]];
          const toStn = state.railCompiledStations[lg.stations[lg.stations.length - 1]];
          const midStns = lg.stations.slice(1, -1).map((si) => state.railCompiledStations[si]).filter(Boolean);
          const isExp = state.routeExpandedLegs.has(idx);
          const isFirst = lg.stations[0] === state.routeOriginIdx;
          const isLast = lg.stations[lg.stations.length - 1] === state.routeDestIdx;

          return `
            <div class="route-leg-card">
              <div class="route-leg-stripe" style="background:${escapeHtml(col)}"></div>
              <div class="route-leg-station">
                <span class="route-pin-badge ${isFirst ? "origin" : "transfer"}">${escapeHtml(isFirst ? t("rail.pinOrigin") : t("rail.pinTransfer"))}</span>
                <span>${escapeHtml(fromStn ? fromStn.name : "")}</span>
              </div>
              <div class="route-leg-line-row">
                <div class="route-leg-line-top">
                  <span class="route-leg-line-name">${escapeHtml(line ? line.name : "")}</span>
                  <span class="rail-cat-pill" style="background:${escapeHtml(col)}">${escapeHtml(line ? railCatLabel(line.cat) : "")}</span>
                </div>
                <div class="route-leg-line-op">${escapeHtml(line ? line.op : "")} · ${escapeHtml(t("rail.rideStops", { n: lg.stations.length - 1 }))}</div>
                ${midStns.length ? `
                  <button type="button" class="route-stops-toggle" data-toggle-leg="${idx}">
                    ${escapeHtml(isExp ? t("rail.hideStops") : t("rail.showStops", { n: midStns.length }))} ${isExp ? "▴" : "▾"}
                  </button>
                  ${isExp ? `<div class="route-stops-list">${midStns.map((ms) => `<div>• ${escapeHtml(ms.name)}</div>`).join("")}</div>` : ""}
                ` : ""}
              </div>
              <div class="route-leg-station">
                <span class="route-pin-badge ${isLast ? "dest" : "transfer"}">${escapeHtml(isLast ? t("rail.pinDest") : t("rail.pinTransfer"))}</span>
                <span>${escapeHtml(toStn ? toStn.name : "")}</span>
              </div>
            </div>
          `;
        }).join("");

        const rawFrom = state.rawRailStations[state.routeOriginIdx];
        const rawTo = state.rawRailStations[state.routeDestIdx];
        const gmapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(originStn.name + "駅")}&destination=${encodeURIComponent(destStn.name + "駅")}&travelmode=transit`;

        resultHtml = `
          ${variantTabs}
          ${summaryHtml}
          <div class="route-legs">${legsHtml}</div>
          <a class="route-gmaps-btn" href="${escapeHtml(gmapsUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(t("rail.openGoogleMaps"))}</a>
        `;
      }
    } else {
      resultHtml = `<div class="route-hint-note">💡 ${escapeHtml(t("rail.pickOnMapHint"))}</div>`;
    }

    el.drawerBody.innerHTML = `
      <div class="group-detail-bar">
        <button type="button" class="small-action-btn" id="btn-route-back-all">← ${escapeHtml(t("rail.backOverview"))}</button>
        <div class="group-detail-actions">
          ${activeRoute ? `<button type="button" class="group-icon-btn" id="btn-route-focus">⌖ ${escapeHtml(t("rail.focusRoute"))}</button>` : ""}
          ${(originStn || destStn) ? `<button type="button" class="group-icon-btn danger" id="btn-route-clear">${escapeHtml(t("rail.clearRoute"))}</button>` : ""}
        </div>
      </div>

      <div class="route-form-card">
        <div class="route-inputs-grid">
          <div class="route-fields">
            <div class="route-field-wrap">
              <span class="route-pin-badge origin">${escapeHtml(t("rail.pinOrigin"))}</span>
              <input type="text" class="route-input" id="route-origin-input" value="${escapeHtml(originStn ? originStn.name : "")}" placeholder="${escapeHtml(t("rail.originPlaceholder"))}" autocomplete="off" />
              <div class="route-ac-list hidden" id="route-origin-ac"></div>
            </div>
            <div class="route-field-wrap">
              <span class="route-pin-badge dest">${escapeHtml(t("rail.pinDest"))}</span>
              <input type="text" class="route-input" id="route-dest-input" value="${escapeHtml(destStn ? destStn.name : "")}" placeholder="${escapeHtml(t("rail.destPlaceholder"))}" autocomplete="off" />
              <div class="route-ac-list hidden" id="route-dest-ac"></div>
            </div>
          </div>
          <button type="button" class="route-swap-btn" id="btn-route-swap" title="${escapeHtml(t("rail.swapBtn"))}">⇅</button>
        </div>
      </div>

      ${resultHtml}
    `;

    // Bind route drawer events
    document.getElementById("btn-route-back-all").addEventListener("click", () => {
      state.railRouteMode = false;
      if (el.btnRailRoute) el.btnRailRoute.classList.remove("active");
      renderRailwayDrawer();
      updateBreadcrumb();
      scheduleRender();
    });
    const focusBtn = document.getElementById("btn-route-focus");
    if (focusBtn && activeRoute) {
      focusBtn.addEventListener("click", () => {
        zoomToBbox(activeRoute.bbox, { drawerOpen: true, padding: 54, duration: 360 });
      });
    }
    const clearBtn = document.getElementById("btn-route-clear");
    if (clearBtn) clearBtn.addEventListener("click", clearRailRoute);

    document.getElementById("btn-route-swap").addEventListener("click", () => {
      const tmp = state.routeOriginIdx;
      state.routeOriginIdx = state.routeDestIdx;
      state.routeDestIdx = tmp;
      if (state.routeOriginIdx != null && state.routeDestIdx != null) computeRailRoute({ focus: false });
      else { renderRailwayDrawer(); scheduleRender(); }
    });

    el.drawerBody.querySelectorAll("[data-route-var]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.routeActiveVariant = Number(btn.dataset.routeVar);
        state.routeExpandedLegs.clear();
        renderRailwayDrawer();
        scheduleRender();
      });
    });

    el.drawerBody.querySelectorAll("[data-toggle-leg]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const li = Number(btn.dataset.toggleLeg);
        if (state.routeExpandedLegs.has(li)) state.routeExpandedLegs.delete(li);
        else state.routeExpandedLegs.add(li);
        renderRailwayDrawer();
      });
    });

    // Autocomplete helper for Origin / Destination inputs
    const bindStationAutocomplete = (inputId, acId, isOrigin) => {
      const inp = document.getElementById(inputId);
      const ac = document.getElementById(acId);
      if (!inp || !ac) return;
      const updateList = () => {
        const q = inp.value.trim().toLowerCase();
        if (!q) { ac.classList.add("hidden"); return; }
        const hits = state.railCompiledStations
          .filter((s) => s.name.toLowerCase().includes(q))
          .sort((a, b) => {
            const aExact = a.name.toLowerCase() === q ? 1 : 0;
            const bExact = b.name.toLowerCase() === q ? 1 : 0;
            if (aExact !== bExact) return bExact - aExact;
            return b.lines.length - a.lines.length;
          })
          .slice(0, 12);
        if (!hits.length) { ac.classList.add("hidden"); return; }
        ac.innerHTML = hits.map((s) => {
          const firstLine = state.railCompiledById.get(s.lines[0]);
          const sub = firstLine ? `${firstLine.name}${s.lines.length > 1 ? ` +${s.lines.length - 1}` : ""}` : "";
          return `
            <button type="button" class="route-ac-item" data-ac-stn="${s.idx}">
              <span>🚉 ${escapeHtml(s.name)}</span>
              <span class="route-ac-sub">${escapeHtml(sub)}</span>
            </button>
          `;
        }).join("");
        ac.classList.remove("hidden");
        ac.querySelectorAll("[data-ac-stn]").forEach((item) => {
          item.addEventListener("mousedown", (e) => {
            e.preventDefault();
            const picked = Number(item.dataset.acStn);
            if (isOrigin) state.routeOriginIdx = picked;
            else state.routeDestIdx = picked;
            ac.classList.add("hidden");
            if (state.routeOriginIdx != null && state.routeDestIdx != null) {
              computeRailRoute({ focus: true });
            } else {
              renderRailwayDrawer();
              scheduleRender();
            }
          });
        });
      };
      inp.addEventListener("input", updateList);
      inp.addEventListener("focus", updateList);
      inp.addEventListener("blur", () => setTimeout(() => ac.classList.add("hidden"), 160));
    };

    bindStationAutocomplete("route-origin-input", "route-origin-ac", true);
    bindStationAutocomplete("route-dest-input", "route-dest-ac", false);
  }

  /* ==================== Geo-Exact Station Photos & Multilingual Wikipedia Intro ==================== */
  const STN_WIKI_STORAGE_KEY = "japanmap_stn_wiki_v1";

  function loadStationWikiFromStorage(cacheKey) {
    if (state.stationWikiCache.has(cacheKey)) return state.stationWikiCache.get(cacheKey);
    try {
      const raw = localStorage.getItem(STN_WIKI_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed[cacheKey]) {
          state.stationWikiCache.set(cacheKey, parsed[cacheKey]);
          return parsed[cacheKey];
        }
      }
    } catch (_) {}
    return null;
  }

  function saveStationWikiToStorage(cacheKey, entry) {
    state.stationWikiCache.set(cacheKey, entry);
    try {
      let store = {};
      const raw = localStorage.getItem(STN_WIKI_STORAGE_KEY);
      if (raw) store = JSON.parse(raw) || {};
      store[cacheKey] = entry;
      const keys = Object.keys(store);
      if (keys.length > 120) {
        keys.slice(0, keys.length - 120).forEach((k) => delete store[k]);
      }
      localStorage.setItem(STN_WIKI_STORAGE_KEY, JSON.stringify(store));
    } catch (_) {}
  }

  async function fetchStationWikiInfo(stnName, lat, lon, lang) {
    const cacheKey = `${stnName}@${lat.toFixed(4)},${lon.toFixed(4)}::${lang}`;
    const cached = loadStationWikiFromStorage(cacheKey);
    if (cached) return cached;

    const baseName = String(stnName || "").replace(/(駅|停留場)$/, "").trim();
    const wantLang = lang === "en" ? "en" : (lang === "ja" ? "ja" : "zh");
    const fetchJson = async (url) => {
      const resp = await fetch(url, { headers: { Accept: "application/json" } });
      if (!resp.ok) return null;
      return resp.json();
    };

    const pickBestJaPage = (pages) => {
      if (!pages.length) return null;
      const isStationTitle = (title) => /(駅|停留場|ケーブル|ロープウェイ)(\s*\(.*\))?$/.test(title);
      const exactStation = pages.find((p) => {
        const tStr = p.title || "";
        return (tStr === `${baseName}駅` || tStr === `${baseName}停留場` || tStr.startsWith(`${baseName}駅 `) || tStr.startsWith(`${baseName}停留場 `));
      });
      if (exactStation) return exactStation;
      const fuzzyStation = pages.find((p) => (p.title || "").includes(baseName) && isStationTitle(p.title || ""));
      if (fuzzyStation) return fuzzyStation;
      return pages.find((p) => isStationTitle(p.title || "")) || null;
    };

    try {
      // 1. Geo-exact lookup on ja.wikipedia.org (disambiguates identical station names accurately!)
      const geoParams = new URLSearchParams({
        action: "query",
        format: "json",
        origin: "*",
        generator: "geosearch",
        ggscoord: `${lat}|${lon}`,
        ggsradius: "700",
        ggslimit: "15",
        prop: "pageimages|extracts|langlinks|info",
        piprop: "thumbnail|original",
        pithumbsize: "800",
        exintro: "1",
        explaintext: "1",
        exsentences: "3",
        inprop: "url",
      });
      if (wantLang !== "ja") geoParams.set("lllang", wantLang);

      let jaPage = null;
      const geoData = await fetchJson(`https://ja.wikipedia.org/w/api.php?${geoParams.toString()}`);
      if (geoData && geoData.query && geoData.query.pages) {
        jaPage = pickBestJaPage(Object.values(geoData.query.pages));
      }

      // 2. Fallback direct title lookup on ja.wikipedia.org if geo-search missed
      if (!jaPage && baseName) {
        const titleParams = new URLSearchParams({
          action: "query",
          format: "json",
          origin: "*",
          redirects: "1",
          titles: `${baseName}駅|${baseName}停留場`,
          prop: "pageimages|extracts|langlinks|info",
          piprop: "thumbnail|original",
          pithumbsize: "800",
          exintro: "1",
          explaintext: "1",
          exsentences: "3",
          inprop: "url",
        });
        if (wantLang !== "ja") titleParams.set("lllang", wantLang);
        const titleData = await fetchJson(`https://ja.wikipedia.org/w/api.php?${titleParams.toString()}`);
        if (titleData && titleData.query && titleData.query.pages) {
          const valid = Object.values(titleData.query.pages).filter((p) => !p.missing && p.extract);
          jaPage = pickBestJaPage(valid) || valid[0] || null;
        }
      }

      if (!jaPage) {
        const emptyRes = { found: false };
        saveStationWikiToStorage(cacheKey, emptyRes);
        return emptyRes;
      }

      let thumb = (jaPage.thumbnail && jaPage.thumbnail.source) || "";
      let origImg = (jaPage.original && jaPage.original.source) || thumb;
      let extract = (jaPage.extract || "").trim();
      let wikiUrl = jaPage.fullurl || `https://ja.wikipedia.org/wiki/${encodeURIComponent(jaPage.title || "")}`;
      let sourceLang = "ja";

      // 3. Upgrade to localized zh-TW or en Wikipedia article via langlinks if available!
      const ll = Array.isArray(jaPage.langlinks) && jaPage.langlinks.length ? jaPage.langlinks[0] : null;
      const targetTitle = ll && (ll["*"] || ll.title);
      if (wantLang !== "ja" && targetTitle) {
        const locParams = new URLSearchParams({
          action: "query",
          format: "json",
          origin: "*",
          titles: targetTitle,
          prop: "extracts|pageimages|info",
          exintro: "1",
          explaintext: "1",
          exsentences: "3",
          piprop: "thumbnail|original",
          pithumbsize: "800",
          inprop: "url",
        });
        if (wantLang === "zh") locParams.set("variant", "zh-tw");
        const locData = await fetchJson(`https://${wantLang}.wikipedia.org/w/api.php?${locParams.toString()}`);
        if (locData && locData.query && locData.query.pages) {
          const lp = Object.values(locData.query.pages).find((p) => !p.missing);
          if (lp) {
            if (lp.extract && lp.extract.trim()) {
              extract = lp.extract.trim();
              sourceLang = wantLang;
            }
            if (lp.fullurl) wikiUrl = lp.fullurl;
            if (!thumb && lp.thumbnail && lp.thumbnail.source) thumb = lp.thumbnail.source;
            if (!origImg && lp.original && lp.original.source) origImg = lp.original.source;
          }
        }
      }

      const result = {
        found: Boolean(thumb || extract),
        title: jaPage.title || stnName,
        thumb,
        origImg: origImg || thumb,
        extract,
        wikiUrl,
        sourceLang,
      };
      saveStationWikiToStorage(cacheKey, result);
      return result;
    } catch (_) {
      return { found: false };
    }
  }

  function renderStationWikiCardHtml(info, stnName, sLat, sLon) {
    const gmapsLink = (typeof sLat === "number" && typeof sLon === "number")
      ? `<a class="stn-wiki-link" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${sLat},${sLon}`)}" target="_blank" rel="noopener noreferrer">${escapeHtml(t("rail.stationOpenMaps"))}</a>`
      : "";
    if (!info || !info.found) {
      return `
        <div class="stn-wiki-body">
          <p class="stn-wiki-empty">${escapeHtml(t("rail.stationWikiNone"))}</p>
          ${gmapsLink ? `<div class="stn-wiki-foot"><span></span><div class="stn-wiki-links">${gmapsLink}</div></div>` : ""}
        </div>
      `;
    }
    const heroHtml = info.thumb
      ? `
        <div class="stn-wiki-hero" id="btn-stn-wiki-hero" title="${escapeHtml(t("rail.stationWikiZoom"))}">
          <img src="${escapeHtml(info.thumb)}" alt="${escapeHtml(stnName)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentElement.style.display='none'" />
          <span class="stn-wiki-zoom-pill">📸 ${escapeHtml(t("rail.stationWikiZoom"))}</span>
        </div>
      `
      : "";
    const curLang = i18n() ? i18n().getLang() : "zh-TW";
    const isFallbackJa = info.sourceLang === "ja" && curLang !== "ja";
    const badgeTxt = isFallbackJa ? t("rail.stationWikiFallbackJa") : "Wikipedia";
    const wikiLink = info.wikiUrl
      ? `<a class="stn-wiki-link" href="${escapeHtml(info.wikiUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(t("rail.stationWikiReadMore"))}</a>`
      : "";
    return `
      ${heroHtml}
      <div class="stn-wiki-body">
        ${info.extract ? `<p class="stn-wiki-text">${escapeHtml(info.extract)}</p>` : ""}
        <div class="stn-wiki-foot">
          <span class="stn-wiki-badge">${escapeHtml(badgeTxt)}</span>
          <div class="stn-wiki-links">${gmapsLink}${wikiLink}</div>
        </div>
      </div>
    `;
  }

  /* Shared Inline Station Detail Panel (Works inside Railway Mode, Regions Mode, AND Group Mode without forcing mode switch!) */
  function renderStationDetailInDrawer(stnIdx, opts = { mode: "railway" }) {
    const s = state.railCompiledStations[stnIdx];
    if (!s) return;
    const mode = opts.mode || "railway";
    el.districtStrip.classList.add("hidden");
    el.drawerBody.scrollTop = 0;
    if (el.drawerScrollWrap) el.drawerScrollWrap.scrollTop = 0;

    const rawStn = state.rawRailStations[s.idx];
    const servingLines = s.lines.map((lid) => state.railCompiledById.get(lid)).filter(Boolean);
    let nearbyAtts = [];
    if (rawStn) {
      const sLon = rawStn[1], sLat = rawStn[2];
      const scored = [];
      const all = allAttractions();
      for (let i = 0; i < all.length; i++) {
        const a = all[i];
        if (typeof a.lat !== "number" || typeof a.lon !== "number") continue;
        if (Math.abs(a.lat - sLat) > 0.05 || Math.abs(a.lon - sLon) > 0.06) continue;
        const dKm = haversineKm(sLon, sLat, a.lon, a.lat);
        if (dKm <= 4.0) scored.push({ dKm, att: a });
      }
      scored.sort((a, b) => a.dKm - b.dKm);
      nearbyAtts = scored.slice(0, 10);
    }

    el.drawerKicker.textContent = t("rail.stationKicker");
    el.drawerTitle.textContent = `🚉 ${s.name}`;
    el.drawerSubtitle.textContent = t("rail.transfersCount", { n: servingLines.length });

    const stnKey = makeStationKey(s.idx);
    const stnInGroups = getGroupsContainingStation(stnKey);
    const isBatchSel = state.batchSelectedStations.has(stnKey);
    const stnGrpLabel = stnInGroups.length
      ? t("groups.inGroupsCount", { n: stnInGroups.length })
      : t("groups.addToGroup");

    const backLabel = mode === "region"
      ? t("map.backToDistrict")
      : mode === "lasso"
        ? t("lasso.drawerTitle")
        : mode === "group"
          ? t("groups.backToList")
          : (state.selectedRailLineId != null ? t("rail.focusLine") : t("rail.backOverview"));

    el.drawerBody.innerHTML = `
      <div class="group-detail-bar">
        <button type="button" class="small-action-btn" id="btn-rail-stn-back">← ${escapeHtml(backLabel)}</button>
        <div class="group-detail-actions">
          <button type="button" class="card-batch-btn${isBatchSel ? " active" : ""}" id="btn-stn-batch-toggle" data-stn-key="${escapeHtml(stnKey)}">
            ${escapeHtml(isBatchSel ? t("groups.batchSelectedCard") : `+ ${t("groups.batchSelectCard")}`)}
          </button>
          ${mode !== "railway" ? `<button type="button" class="group-icon-btn" id="btn-stn-open-rail">🚅 ${escapeHtml(t("groups.jumpToRailMap"))}</button>` : ""}
        </div>
      </div>
      <div class="stn-wiki-card" id="stn-wiki-card" data-stn-wiki-key="${escapeHtml(stnKey)}">
        <div class="stn-wiki-loading">
          <span class="stn-wiki-spinner"></span>
          <span>${escapeHtml(t("rail.stationWikiLoading"))}</span>
        </div>
      </div>
      <div class="station-route-actions">
        <button type="button" class="stn-route-btn origin" id="btn-stn-set-origin">🟢 ${escapeHtml(t("rail.setOrigin"))}</button>
        <button type="button" class="stn-route-btn dest" id="btn-stn-set-dest">🔴 ${escapeHtml(t("rail.setDest"))}</button>
      </div>
      <button type="button" class="stn-group-btn${stnInGroups.length ? " active" : ""}" id="btn-stn-add-group">
        <span>📁</span>
        <span>${escapeHtml(stnGrpLabel)}</span>
      </button>
      <div class="drawer-section-bar">
        <h3>${escapeHtml(t("rail.stationLinesHeading", { n: servingLines.length }))}</h3>
      </div>
      <div class="rail-transfer-list">
        ${servingLines.map((ll) => buildRailLineCardHtml(ll)).join("")}
      </div>
      ${nearbyAtts.length ? `
        <div class="drawer-section-bar" style="margin-top:6px;">
          <h3>${escapeHtml(t("rail.stationNearbyHeading", { n: nearbyAtts.length }))}</h3>
        </div>
        ${nearbyAtts.map((entry) => {
          const distTxt = entry.dKm < 1
            ? `${Math.max(50, Math.round(entry.dKm * 1000))}m`
            : `${entry.dKm.toFixed(1)} km`;
          return `<div class="rail-near-dist-wrap"><div class="rail-near-dist-badge">📍 ~${distTxt}</div>${buildCardHtml(entry.att, true)}</div>`;
        }).join("")}
      ` : ""}
    `;

    document.getElementById("btn-rail-stn-back").addEventListener("click", () => {
      if (mode === "region") {
        state.selectedRegionStationIdx = null;
        renderPrefectureDrawer();
        scheduleRender();
      } else if (mode === "lasso") {
        renderLassoDrawer();
        scheduleRender();
      } else if (mode === "group") {
        renderGroupsDrawer();
        scheduleRender();
      } else {
        state.selectedRailStationIdx = null;
        renderRailwayDrawer();
        updateBreadcrumb();
        scheduleRender();
      }
    });
    const batchBtn = document.getElementById("btn-stn-batch-toggle");
    if (batchBtn) {
      batchBtn.addEventListener("click", () => toggleBatchStation(s.idx));
    }
    const openRailBtn = document.getElementById("btn-stn-open-rail");
    if (openRailBtn) {
      openRailBtn.addEventListener("click", () => {
        setAppMode("railway").then(() => selectRailStation(s.idx, { pan: true }));
      });
    }
    document.getElementById("btn-stn-set-origin").addEventListener("click", () => {
      if (state.appMode !== "railway") {
        setAppMode("railway").then(() => openRailRoutePlanner({ originIdx: s.idx }));
      } else {
        openRailRoutePlanner({ originIdx: s.idx });
      }
    });
    document.getElementById("btn-stn-set-dest").addEventListener("click", () => {
      if (state.appMode !== "railway") {
        setAppMode("railway").then(() => openRailRoutePlanner({ destIdx: s.idx }));
      } else {
        openRailRoutePlanner({ destIdx: s.idx });
      }
    });
    document.getElementById("btn-stn-add-group").addEventListener("click", () => {
      openGroupPickerModalForStation(stnKey, s.name);
    });
    el.drawerBody.querySelectorAll("[data-rail-line]").forEach((card) => {
      card.addEventListener("click", (e) => {
        const lid = Number(card.dataset.railLine);
        const isMulti = Boolean(e.ctrlKey || e.metaKey);
        if (state.appMode !== "railway") {
          setAppMode("railway").then(() => selectRailLine(lid, { focus: true, multi: isMulti }));
        } else {
          selectRailLine(lid, { focus: true, multi: isMulti });
        }
      });
    });
    bindCardEvents(el.drawerBody);

    // Hydrate geo-exact Station Photo & Introduction from Wikipedia (cached instantly on revisit!)
    if (rawStn) {
      const sLon = rawStn[1], sLat = rawStn[2];
      const curLang = i18n() ? i18n().getLang() : "zh-TW";
      const renderWikiIntoBox = (info) => {
        const box = document.getElementById("stn-wiki-card");
        if (!box || box.dataset.stnWikiKey !== stnKey) return;
        box.innerHTML = renderStationWikiCardHtml(info, s.name, sLat, sLon);
        const heroBtn = document.getElementById("btn-stn-wiki-hero");
        if (heroBtn && info && (info.origImg || info.thumb)) {
          heroBtn.addEventListener("click", () => {
            openLightbox([info.origImg || info.thumb], `🚉 ${s.name}`, 0);
          });
        }
      };
      const immediate = loadStationWikiFromStorage(`${s.name}@${sLat.toFixed(4)},${sLon.toFixed(4)}::${curLang}`);
      if (immediate) {
        renderWikiIntoBox(immediate);
      } else {
        fetchStationWikiInfo(s.name, sLat, sLon, curLang).then(renderWikiIntoBox);
      }
    }
  }

  function renderStationTimelineRowHtml(si, extraBadgeHtml = "") {
    const s = state.railCompiledStations[si];
    if (!s) return "";
    const isHub = s.lines.length >= 2;
    const isBatch = state.batchSelectedStations.has(makeStationKey(si));
    const badge = extraBadgeHtml || (isHub ? `<span class="rail-transfer-badge">${escapeHtml(t("rail.transfersCount", { n: s.lines.length }))}</span>` : "");
    return `
      <div class="rail-stn-row">
        <button type="button" class="rail-stn-item${isHub ? " hub" : ""}" data-rail-stn="${si}">
          <span class="rail-stn-name">${escapeHtml(s.name)}</span>
          ${badge}
        </button>
        <button type="button" class="rail-stn-batch-btn${isBatch ? " active" : ""}" data-batch-stn-idx="${si}" title="${escapeHtml(t("groups.batchSelectCard"))}">${isBatch ? "✓" : "＋"}</button>
      </div>
    `;
  }

  function bindStationTimelineEvents(container) {
    container.querySelectorAll("[data-rail-stn]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const idx = Number(btn.dataset.railStn);
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          toggleBatchStation(idx);
          return;
        }
        selectRailStation(idx, { pan: true });
      });
    });
    container.querySelectorAll("[data-batch-stn-idx]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleBatchStation(Number(btn.dataset.batchStnIdx));
      });
    });
  }

  function renderLineTrainTypesHtml(lineId) {
    const list = state.railTrainTypes && state.railTrainTypes[String(lineId)];
    if (!Array.isArray(list) || !list.length) return "";
    const lang = i18n() ? i18n().getLang() : "zh-TW";
    let hasPaid = false;
    const pills = list.map((item) => {
      const [ja, zh, en, tier, paid] = item;
      const label = lang === "en" ? (en || ja) : (lang === "ja" ? ja : (zh || ja));
      if (paid) hasPaid = true;
      const cls = `tier-${tier || "local"}`;
      const paidHtml = paid ? `<span class="train-paid-badge">🎟️ ${escapeHtml(t("rail.servicesPaidTag"))}</span>` : "";
      return `<span class="train-type-pill ${escapeHtml(cls)}">${escapeHtml(label)}${paidHtml}</span>`;
    }).join("");
    return `
      <div class="rail-services-card" id="rail-services-card">
        <div class="rail-services-head">
          <span>${escapeHtml(t("rail.servicesHeading", { n: list.length }))}</span>
        </div>
        <div class="rail-services-pills">${pills}</div>
        ${hasPaid ? `<div class="rail-services-legend">${escapeHtml(t("rail.servicesPaidLegend"))}</div>` : ""}
      </div>
    `;
  }

  function renderRailwayDrawer() {
    el.districtStrip.classList.add("hidden");
    el.drawerBody.scrollTop = 0;
    if (el.drawerScrollWrap) el.drawerScrollWrap.scrollTop = 0;

    if (state.railRouteMode) {
      renderRailRouteDrawer();
      return;
    }

    const attById = getAttractionByIdMap();

    // View C: Selected Station (reuses shared inline Station Detail Panel!)
    if (state.selectedRailStationIdx != null) {
      renderStationDetailInDrawer(state.selectedRailStationIdx, { mode: "railway" });
      return;
    }

    // View B-Multi: Multiple Selected Rail Lines (Ctrl / Cmd Multi-Select Comparison!)
    const selLines = getActiveSelectedRailLines();
    if (selLines.length >= 2) {
      const uniqueStnSet = new Set();
      const stnHitCount = new Map();
      const nearAttSet = new Set();
      let totalKm = 0;
      for (const l of selLines) {
        totalKm += (l.km || 0);
        for (const si of l.stns) {
          uniqueStnSet.add(si);
          stnHitCount.set(si, (stnHitCount.get(si) || 0) + 1);
        }
        if (l.nearAtts) l.nearAtts.forEach((aid) => nearAttSet.add(aid));
      }
      const sharedHubIdxs = Array.from(stnHitCount.entries())
        .filter(([, cnt]) => cnt >= 2)
        .map(([si]) => si);
      const nearbyAtts = Array.from(nearAttSet).map((id) => attById.get(id)).filter(Boolean);

      el.drawerKicker.textContent = t("modes.railway");
      el.drawerTitle.textContent = t("rail.multiLinesTitle", { n: selLines.length });
      el.drawerSubtitle.textContent = t("rail.multiLinesSub", {
        stns: uniqueStnSet.size,
        km: Math.round(totalKm * 10) / 10,
        atts: nearbyAtts.length,
      });

      const lineChipsHtml = selLines.map((l) => `
        <span class="multi-sel-chip">
          <span class="multi-sel-chip-dot" style="background:${escapeHtml(l.col)}"></span>
          <span class="multi-sel-chip-name" data-ml-solo="${l.id}">${escapeHtml(l.name)}</span>
          <button type="button" class="multi-sel-chip-x" data-ml-remove="${l.id}" title="移除">✕</button>
        </span>
      `).join("");

      const sharedHtml = sharedHubIdxs.length
        ? `
          <div class="drawer-section-bar">
            <h3>${escapeHtml(t("rail.multiSharedHubs", { n: sharedHubIdxs.length }))}</h3>
          </div>
          <div class="rail-timeline" style="--line-col:#d35400">
            ${sharedHubIdxs.map((si) => renderStationTimelineRowHtml(si, `<span class="rail-interchange-badge">🔀 ${stnHitCount.get(si)} 路線交會</span>`)).join("")}
          </div>
        `
        : "";

      const perLineStationsHtml = selLines.map((l) => `
        <div class="rail-multi-line-hdr">
          <span class="multi-sel-chip-dot" style="background:${escapeHtml(l.col)}"></span>
          <span>${escapeHtml(l.name)}（${escapeHtml(t("rail.stationsCount", { n: l.stns.length }))}）</span>
        </div>
        <div class="rail-timeline" style="--line-col:${escapeHtml(l.col)}">
          ${l.stns.map((si) => renderStationTimelineRowHtml(si)).join("")}
        </div>
      `).join("");

      const bodyContent = state.railDrawerTab === "nearby"
        ? (nearbyAtts.length
            ? nearbyAtts.map((a) => buildCardHtml(a, true)).join("")
            : `<div class="guide-card"><div class="guide-icon">🗾</div><p>${escapeHtml(t("rail.noNearbyAtts"))}</p></div>`)
        : `${sharedHtml}${perLineStationsHtml}`;

      el.drawerBody.innerHTML = `
        <div class="group-detail-bar">
          <button type="button" class="small-action-btn" id="btn-rail-back-all">← ${escapeHtml(t("rail.backOverview"))}</button>
          <button type="button" class="group-icon-btn" id="btn-rail-focus">⌖ ${escapeHtml(t("rail.multiFocusLines"))}</button>
        </div>
        <div class="multi-sel-chips">${lineChipsHtml}</div>
        <div class="multi-ctrl-note">${escapeHtml(t("rail.multiCtrlHint"))}</div>
        <div class="rail-tab-row">
          <button type="button" class="rail-tab-btn${state.railDrawerTab === "stations" ? " active" : ""}" data-rail-tab="stations">${escapeHtml(t("rail.tabStations", { n: uniqueStnSet.size }))}</button>
          <button type="button" class="rail-tab-btn${state.railDrawerTab === "nearby" ? " active" : ""}" data-rail-tab="nearby">${escapeHtml(t("rail.tabNearby", { n: nearbyAtts.length }))}</button>
        </div>
        ${bodyContent}
      `;

      document.getElementById("btn-rail-back-all").addEventListener("click", () => {
        state.selectedRailLineId = null;
        state.selectedRailLineIds.clear();
        state.selectedRailStationIdx = null;
        renderRailwayDrawer();
        updateBreadcrumb();
        updateRailHintText();
        scheduleRender();
      });
      document.getElementById("btn-rail-focus").addEventListener("click", () => {
        zoomToBbox(unionBboxes(selLines.map((l) => l.bbox)), { drawerOpen: true, padding: 48, duration: 360 });
      });
      el.drawerBody.querySelectorAll("[data-ml-solo]").forEach((sp) => {
        sp.addEventListener("click", () => selectRailLine(Number(sp.dataset.mlSolo), { focus: true, multi: false }));
      });
      el.drawerBody.querySelectorAll("[data-ml-remove]").forEach((btn) => {
        btn.addEventListener("click", () => selectRailLine(Number(btn.dataset.mlRemove), { focus: false, multi: true }));
      });
      el.drawerBody.querySelectorAll("[data-rail-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.railDrawerTab = btn.dataset.railTab;
          renderRailwayDrawer();
        });
      });
      bindStationTimelineEvents(el.drawerBody);
      bindCardEvents(el.drawerBody);
      return;
    }

    // View B: Selected Rail Line (Ordered Station Timeline + Nearby Attractions Tab)
    if (state.selectedRailLineId != null) {
      const l = state.railCompiledById.get(state.selectedRailLineId);
      if (!l) return;
      const nearbyAtts = (l.nearAtts || []).map((id) => attById.get(id)).filter(Boolean);

      el.drawerKicker.textContent = `${railCatLabel(l.cat)} · ${railClassLabel(l.rc)}`;
      el.drawerTitle.textContent = l.name;
      el.drawerSubtitle.textContent = `${l.op} · ${t("rail.stationsCount", { n: l.stns.length })}`;

      const bodyContent = state.railDrawerTab === "nearby"
        ? (nearbyAtts.length
            ? nearbyAtts.map((a) => buildCardHtml(a, true)).join("")
            : `<div class="guide-card"><div class="guide-icon">🗾</div><p>${escapeHtml(t("rail.noNearbyAtts"))}</p></div>`)
        : `
          <div class="rail-timeline" style="--line-col:${escapeHtml(l.col)}">
            ${l.stns.map((si) => renderStationTimelineRowHtml(si)).join("")}
          </div>
        `;

      el.drawerBody.innerHTML = `
        <div class="group-detail-bar">
          <button type="button" class="small-action-btn" id="btn-rail-back-all">← ${escapeHtml(t("rail.backOverview"))}</button>
          <button type="button" class="group-icon-btn" id="btn-rail-focus">⌖ ${escapeHtml(t("rail.focusLine"))}</button>
        </div>
        ${renderLineTrainTypesHtml(l.id)}
        <div class="rail-tab-row">
          <button type="button" class="rail-tab-btn${state.railDrawerTab === "stations" ? " active" : ""}" data-rail-tab="stations">${escapeHtml(t("rail.tabStations", { n: l.stns.length }))}</button>
          <button type="button" class="rail-tab-btn${state.railDrawerTab === "nearby" ? " active" : ""}" data-rail-tab="nearby">${escapeHtml(t("rail.tabNearby", { n: nearbyAtts.length }))}</button>
        </div>
        ${bodyContent}
      `;

      document.getElementById("btn-rail-back-all").addEventListener("click", () => {
        state.selectedRailLineId = null;
        state.selectedRailLineIds.clear();
        state.selectedRailStationIdx = null;
        renderRailwayDrawer();
        updateBreadcrumb();
        updateRailHintText();
        scheduleRender();
      });
      document.getElementById("btn-rail-focus").addEventListener("click", () => {
        zoomToBbox(l.bbox, { drawerOpen: true, padding: 48, duration: 360 });
      });
      el.drawerBody.querySelectorAll("[data-rail-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.railDrawerTab = btn.dataset.railTab;
          renderRailwayDrawer();
        });
      });
      bindStationTimelineEvents(el.drawerBody);
      if (state.railDrawerTab === "nearby") bindCardEvents(el.drawerBody);
      return;
    }

    // View A: Railway Overview Directory (with Multi-Filter & Sort Toolbar)
    const { k, tx, ty } = state.cam;
    const viewBbox = state.railOnlyInView
      ? [-tx / k, -ty / k, (stageWidth - tx) / k, (stageHeight - ty) / k]
      : null;

    // Build operator dropdown choices from currently region/type-matched lines
    const opCounts = new Map();
    for (let i = 0; i < state.railCompiledLines.length; i++) {
      const l = state.railCompiledLines[i];
      if (state.activeRailCat !== "all" && l.cat !== state.activeRailCat) continue;
      if (!matchesSubType(l, state.railSubTypeFilter)) continue;
      if (state.railRegionFilter !== "all" && !l.regs.includes(state.railRegionFilter)) continue;
      opCounts.set(l.op, (opCounts.get(l.op) || 0) + 1);
    }
    if (state.railOpFilter !== "all" && !opCounts.has(state.railOpFilter)) {
      state.railOpFilter = "all";
    }
    const sortedOps = Array.from(opCounts.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

    const filtered = state.railCompiledLines.filter((l) => lineMatchesRailFilters(l, viewBbox));

    // Apply Sorting
    if (state.railSortBy === "stns-desc") {
      filtered.sort((a, b) => b.stns.length - a.stns.length || b.km - a.km);
    } else if (state.railSortBy === "stns-asc") {
      filtered.sort((a, b) => a.stns.length - b.stns.length || a.km - b.km);
    } else if (state.railSortBy === "km-desc") {
      filtered.sort((a, b) => b.km - a.km || b.stns.length - a.stns.length);
    } else if (state.railSortBy === "km-asc") {
      filtered.sort((a, b) => a.km - b.km || a.stns.length - b.stns.length);
    } else if (state.railSortBy === "atts-desc") {
      filtered.sort((a, b) => (b.nearAtts.length - a.nearAtts.length) || (b.stns.length - a.stns.length));
    } else if (state.railSortBy === "name-asc") {
      filtered.sort((a, b) => a.name.localeCompare(b.name, "ja"));
    }

    el.drawerKicker.textContent = t("rail.overviewKicker");
    el.drawerTitle.textContent = t("rail.overviewTitle");
    el.drawerSubtitle.textContent = t("rail.overviewSub", {
      lines: state.railCompiledLines.length,
      stations: state.railCompiledStations.length,
    });

    const curTypeVal = state.railSubTypeFilter !== "all" ? `sub:${state.railSubTypeFilter}` : state.activeRailCat;
    const anyFilterActive =
      state.activeRailCat !== "all" ||
      state.railRegionFilter !== "all" ||
      state.railSubTypeFilter !== "all" ||
      state.railOpFilter !== "all" ||
      state.railOnlyWithAtts ||
      state.railOnlyInView ||
      state.railSortBy !== "default" ||
      Boolean((state.railFilterText || "").trim());

    const regionKeys = ["hokkaido", "tohoku", "kanto", "chubu", "kinki", "chugoku", "shikoku", "kyushu"];
    const displayList = filtered.slice(0, state.railListLimit);
    const remaining = Math.max(0, filtered.length - displayList.length);

    el.drawerBody.innerHTML = `
      <button type="button" class="primary-btn" id="btn-overview-open-route" style="width:100%">🧭 ${escapeHtml(t("rail.routeTitle"))}</button>
      <input type="text" class="rail-inline-filter" id="rail-inline-filter" value="${escapeHtml(state.railFilterText)}" placeholder="${escapeHtml(t("rail.filterLinesPlaceholder"))}" autocomplete="off" />

      <div class="rail-filter-grid">
        <select class="rail-select" id="rail-region-select" aria-label="Region">
          <option value="all"${state.railRegionFilter === "all" ? " selected" : ""}>${escapeHtml(t("rail.filterRegionAll"))}</option>
          ${regionKeys.map((rk) => `<option value="${rk}"${state.railRegionFilter === rk ? " selected" : ""}>${escapeHtml(t(`regions.${rk}`))}</option>`).join("")}
        </select>

        <select class="rail-select" id="rail-type-select" aria-label="Rail Type">
          <option value="all"${curTypeVal === "all" ? " selected" : ""}>${escapeHtml(t("rail.filterTypeAll"))}</option>
          <option value="shinkansen"${curTypeVal === "shinkansen" ? " selected" : ""}>${escapeHtml(t("rail.catShinkansen"))}</option>
          <option value="jr"${curTypeVal === "jr" ? " selected" : ""}>${escapeHtml(t("rail.catJr"))}</option>
          <option value="subway"${curTypeVal === "subway" ? " selected" : ""}>${escapeHtml(t("rail.catSubway"))}</option>
          <option value="private"${curTypeVal === "private" ? " selected" : ""}>${escapeHtml(t("rail.catPrivate"))}</option>
          <option value="third"${curTypeVal === "third" ? " selected" : ""}>${escapeHtml(t("rail.catThird"))}</option>
          <option value="sub:streetcar"${curTypeVal === "sub:streetcar" ? " selected" : ""}>${escapeHtml(t("rail.filterTypeStreetcar"))}</option>
          <option value="sub:monorail"${curTypeVal === "sub:monorail" ? " selected" : ""}>${escapeHtml(t("rail.filterTypeMonorail"))}</option>
          <option value="sub:cable"${curTypeVal === "sub:cable" ? " selected" : ""}>${escapeHtml(t("rail.filterTypeCable"))}</option>
          <option value="sub:agt"${curTypeVal === "sub:agt" ? " selected" : ""}>${escapeHtml(t("rail.filterTypeAgt"))}</option>
        </select>

        <select class="rail-select" id="rail-op-select" aria-label="Operator">
          <option value="all"${state.railOpFilter === "all" ? " selected" : ""}>${escapeHtml(t("rail.filterOpAll"))} (${sortedOps.length})</option>
          ${sortedOps.map(([opName, cnt]) => `<option value="${escapeHtml(opName)}"${state.railOpFilter === opName ? " selected" : ""}>${escapeHtml(opName)} (${cnt})</option>`).join("")}
        </select>

        <select class="rail-select" id="rail-sort-select" aria-label="Sort">
          <option value="default"${state.railSortBy === "default" ? " selected" : ""}>${escapeHtml(t("rail.sortDefault"))}</option>
          <option value="stns-desc"${state.railSortBy === "stns-desc" ? " selected" : ""}>${escapeHtml(t("rail.sortStnsDesc"))}</option>
          <option value="stns-asc"${state.railSortBy === "stns-asc" ? " selected" : ""}>${escapeHtml(t("rail.sortStnsAsc"))}</option>
          <option value="km-desc"${state.railSortBy === "km-desc" ? " selected" : ""}>${escapeHtml(t("rail.sortKmDesc"))}</option>
          <option value="km-asc"${state.railSortBy === "km-asc" ? " selected" : ""}>${escapeHtml(t("rail.sortKmAsc"))}</option>
          <option value="atts-desc"${state.railSortBy === "atts-desc" ? " selected" : ""}>${escapeHtml(t("rail.sortAttsDesc"))}</option>
          <option value="name-asc"${state.railSortBy === "name-asc" ? " selected" : ""}>${escapeHtml(t("rail.sortNameAsc"))}</option>
        </select>
      </div>

      <div class="rail-quick-toggles">
        <button type="button" class="rail-toggle-chip${state.railOnlyWithAtts ? " active" : ""}" id="btn-rail-toggle-atts">${escapeHtml(t("rail.toggleHasAtts"))}</button>
        <button type="button" class="rail-toggle-chip${state.railOnlyInView ? " active" : ""}" id="btn-rail-toggle-view">${escapeHtml(t("rail.toggleInView"))}</button>
        ${anyFilterActive ? `<button type="button" class="rail-reset-btn" id="btn-rail-reset-filters">↺ ${escapeHtml(t("rail.resetFilters"))}</button>` : ""}
      </div>

      <div class="drawer-section-bar">
        <h3>🚅 ${escapeHtml(t("rail.linesCount", { n: filtered.length }))}</h3>
      </div>
      ${displayList.length
        ? displayList.map((l) => buildRailLineCardHtml(l)).join("")
        : `<div class="guide-card"><div class="guide-icon">🔎</div><p>${escapeHtml(t("rail.emptyFilterResult"))}</p></div>`}
      ${remaining > 0 ? `<button type="button" class="pill-btn" id="btn-rail-load-more" style="width:100%;justify-content:center;">＋ ${escapeHtml(t("rail.linesCount", { n: remaining }))}</button>` : ""}
    `;

    const routeBtn = document.getElementById("btn-overview-open-route");
    if (routeBtn) routeBtn.addEventListener("click", () => openRailRoutePlanner());

    document.getElementById("rail-region-select").addEventListener("change", (e) => {
      state.railRegionFilter = e.target.value;
      state.railListLimit = 40;
      renderRailwayDrawer();
      scheduleRender();
    });

    document.getElementById("rail-type-select").addEventListener("change", (e) => {
      const val = e.target.value;
      if (val.startsWith("sub:")) {
        state.activeRailCat = "tram";
        state.railSubTypeFilter = val.slice(4);
      } else {
        state.activeRailCat = val;
        state.railSubTypeFilter = "all";
      }
      state.railListLimit = 40;
      document.querySelectorAll(".rail-chip").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.railCat === state.activeRailCat);
      });
      renderRailwayDrawer();
      scheduleRender();
    });

    document.getElementById("rail-op-select").addEventListener("change", (e) => {
      state.railOpFilter = e.target.value;
      state.railListLimit = 40;
      renderRailwayDrawer();
      scheduleRender();
    });

    document.getElementById("rail-sort-select").addEventListener("change", (e) => {
      state.railSortBy = e.target.value;
      state.railListLimit = 40;
      renderRailwayDrawer();
    });

    document.getElementById("btn-rail-toggle-atts").addEventListener("click", () => {
      state.railOnlyWithAtts = !state.railOnlyWithAtts;
      state.railListLimit = 40;
      renderRailwayDrawer();
      scheduleRender();
    });

    document.getElementById("btn-rail-toggle-view").addEventListener("click", () => {
      state.railOnlyInView = !state.railOnlyInView;
      state.railListLimit = 40;
      renderRailwayDrawer();
    });

    const resetBtn = document.getElementById("btn-rail-reset-filters");
    if (resetBtn) resetBtn.addEventListener("click", resetAllRailFilters);

    const moreBtn = document.getElementById("btn-rail-load-more");
    if (moreBtn) {
      moreBtn.addEventListener("click", () => {
        state.railListLimit += 60;
        renderRailwayDrawer();
      });
    }

    const filterInput = document.getElementById("rail-inline-filter");
    if (filterInput) {
      let filterTimer = 0;
      filterInput.addEventListener("input", (e) => {
        const val = e.target.value;
        const pos = e.target.selectionStart;
        clearTimeout(filterTimer);
        filterTimer = setTimeout(() => {
          state.railFilterText = val;
          state.railListLimit = 40;
          renderRailwayDrawer();
          scheduleRender();
          const nextInp = document.getElementById("rail-inline-filter");
          if (nextInp) {
            nextInp.focus();
            nextInp.setSelectionRange(pos, pos);
          }
        }, 140);
      });
    }
    bindRailLineCardEvents(el.drawerBody);
  }

  function buildRailLineCardHtml(l) {
    const kmTxt = l.km ? `${l.km} km` : "";
    const attBadge = l.nearAtts && l.nearAtts.length ? `<span class="rail-att-mini">✨ ${l.nearAtts.length}</span>` : "";
    const isSel = state.selectedRailLineIds.has(l.id);
    return `
      <div class="rail-line-card${isSel ? " selected" : ""}" data-rail-line="${l.id}">
        <div class="rail-line-stripe" style="background:${escapeHtml(l.col)}"></div>
        <div class="rail-line-info">
          <div class="rail-line-name">${escapeHtml(l.name)}</div>
          <div class="rail-line-op">${escapeHtml(l.op)} · ${escapeHtml(railClassLabel(l.rc))}</div>
        </div>
        <div class="rail-line-badges">
          <span class="rail-cat-pill" style="background:${escapeHtml(l.col)}">${escapeHtml(railCatLabel(l.cat))}</span>
          <div class="rail-meta-sub">
            <span>${escapeHtml(t("rail.stationsCount", { n: l.stns.length }))}${kmTxt ? ` · ${kmTxt}` : ""}</span>
            ${attBadge}
          </div>
        </div>
      </div>
    `;
  }

  function bindRailLineCardEvents(container) {
    container.querySelectorAll("[data-rail-line]").forEach((card) => {
      card.addEventListener("click", (e) =>
        selectRailLine(Number(card.dataset.railLine), { focus: true, multi: Boolean(e.ctrlKey || e.metaKey) })
      );
    });
  }

  async function setAppMode(nextMode) {
    const mode = nextMode === "railway" ? "railway" : (nextMode === "groups" ? "groups" : "attractions");
    if (state.appMode === mode && (mode !== "railway" || state.railLoaded)) return;
    state.appMode = mode;
    state.selectedAirportIata = null;
    state.hoverTarget = null;
    hideTooltip();

    const isRail = mode === "railway";
    const isGroups = mode === "groups";
    el.app.classList.toggle("mode-railway", isRail);
    el.app.classList.toggle("mode-groups", isGroups);
    document.querySelectorAll(".mode-tab").forEach((btn) => {
      const act = btn.dataset.appMode === mode;
      btn.classList.toggle("active", act);
      btn.setAttribute("aria-selected", act ? "true" : "false");
    });

    if (el.regionBar) el.regionBar.classList.toggle("hidden", isRail || isGroups);
    if (el.railFilterBar) el.railFilterBar.classList.toggle("hidden", !isRail);
    if (el.groupModeBar) el.groupModeBar.classList.toggle("hidden", !isGroups);
    if (el.btnRailList) el.btnRailList.classList.toggle("hidden", !isRail);
    if (el.btnRailRoute) el.btnRailRoute.classList.toggle("hidden", !isRail);
    if (el.btnGroupList) el.btnGroupList.classList.toggle("hidden", !isGroups);
    if (el.btnLassoDraw) el.btnLassoDraw.classList.toggle("hidden", isGroups);
    if (isGroups && (state.lassoMode || state.lassoPath2d)) clearLasso({ closePanel: false });
    if (el.groupFilterBanner) el.groupFilterBanner.classList.add("hidden");
    if (el.searchDropdown) el.searchDropdown.classList.add("hidden");
    if (el.searchInput) {
      el.searchInput.value = "";
      el.searchClear.classList.add("hidden");
      el.searchInput.placeholder = isRail ? t("rail.searchPlaceholder") : t("search.placeholder");
    }

    if (isRail) {
      el.btnBackJapan.classList.add("hidden");
      el.btnToggleIslands.classList.add("hidden");
      el.btnFavorites.classList.remove("active");
      if (el.btnGroups) el.btnGroups.classList.remove("active");
      el.app.classList.remove("in-subview");

      await ensureRailwayDataLoaded();
      if (state.appMode !== "railway") return;

      openDrawer();
      if (isMobileViewport()) setMobileSheetState("peek");
      renderRailwayDrawer();
      updateBreadcrumb();
      updateRailHintText();
      if (state.selectedRailLineId != null) {
        const l = state.railCompiledById.get(state.selectedRailLineId);
        if (l) zoomToBbox(l.bbox, { drawerOpen: true, padding: 48, duration: 320 });
      } else {
        resetToJapanCamera(300);
      }
      scheduleRender();
    } else if (isGroups) {
      el.btnBackJapan.classList.add("hidden");
      el.btnToggleIslands.classList.add("hidden");
      el.btnFavorites.classList.remove("active");
      if (el.btnGroups) el.btnGroups.classList.add("active");
      el.app.classList.remove("in-subview");

      if (state.showRailsLayer && !state.railLoaded && !state.railLoading) {
        ensureRailwayDataLoaded({ silent: true }).then(() => {
          if (state.appMode === "groups") scheduleRender();
        });
      }

      renderGroupModeBar();
      renderGroupsDrawer();
      if (isMobileViewport()) setMobileSheetState("peek");
      el.mapHintText.textContent = state.sharedTrip
        ? t("share.sharedModeBarTag", { name: state.sharedTrip.name })
        : (state.user ? t("groups.modeHint") : t("groups.modeHintSignIn"));
      focusGroupModeCamera(state.activeGroupMapFilterId, 340);
      updateBreadcrumb();
      scheduleRender();
    } else {
      if (el.btnGroups) el.btnGroups.classList.remove("active");
      if (state.selectedPrefCode) {
        // Railway / Groups Mode reuse state.mode, so restore it for the prefecture that is still selected
        const pref = state.prefByCode.get(state.selectedPrefCode);
        state.mode = "prefecture";
        el.app.classList.add("in-subview");
        el.regionBar.classList.add("fade-out");
        el.btnBackJapan.classList.remove("hidden");
        el.btnToggleIslands.classList.toggle("hidden", !(pref && Array.isArray(pref.excludeCodesInFit) && pref.excludeCodesInFit.length));
        renderPrefectureDrawer();
        openDrawer();
        focusPrefectureCamera(state.selectedPrefCode, 300);
      } else if (state.selectedPrefCodes.size > 0) {
        state.mode = "japan";
        el.app.classList.add("in-subview");
        el.regionBar.classList.add("fade-out");
        el.btnBackJapan.classList.remove("hidden");
        renderMultiPrefDrawer();
        openDrawer();
        focusMultiSelectedPrefs(300);
      } else {
        state.mode = "japan";
        el.regionBar.classList.remove("fade-out");
        closeDrawer();
        resetToJapanCamera(300);
      }
      updateAttractionHintText();
      updateBreadcrumb();
      scheduleRender();
    }
  }

  /* -------------------- Search -------------------- */
  /* 0 = exact, 1 = starts with, 2 = contains — so 「京都」 lists 京都府 before 東京都 */
  function searchRank(q, ...names) {
    let best = 2;
    for (const n of names) {
      const s = String(n || "").toLowerCase();
      if (s === q) return 0;
      if (s.startsWith(q)) best = 1;
    }
    return best;
  }

  function renderSearchDropdown(rawQuery) {
    const q = rawQuery.trim().toLowerCase();
    el.searchClear.classList.toggle("hidden", !q);
    if (!q) {
      el.searchDropdown.classList.add("hidden");
      return;
    }

    if (state.appMode === "railway" && state.railLoaded) {
      const airportHits = state.compiledAirports
        .filter(
          (a) =>
            a.iata.toLowerCase().includes(q) ||
            a.icao.toLowerCase().includes(q) ||
            a.nameZh.toLowerCase().includes(q) ||
            a.nameJa.toLowerCase().includes(q) ||
            a.nameEn.toLowerCase().includes(q)
        )
        .slice(0, 5);
      const lineHits = state.railCompiledLines
        .filter((l) => l.name.toLowerCase().includes(q) || l.op.toLowerCase().includes(q))
        .slice(0, 7);
      const stnHits = state.railCompiledStations
        .filter((s) => s.name.toLowerCase().includes(q))
        .sort((a, b) => searchRank(q, a.name) - searchRank(q, b.name) || b.lines.length - a.lines.length)
        .slice(0, 8);

      if (!airportHits.length && !lineHits.length && !stnHits.length) {
        el.searchDropdown.innerHTML = `<div class="search-empty">${escapeHtml(t("rail.noResults", { query: rawQuery }))}</div>`;
        el.searchDropdown.classList.remove("hidden");
        return;
      }

      const html = [];
      if (airportHits.length) {
        html.push(`<div class="search-group-title">${escapeHtml(t("search.groupAirports"))}</div>`);
        for (const a of airportHits) {
          const pref = state.prefByCode.get(a.prefCode);
          html.push(`
            <button class="search-item" data-search-airport="${escapeHtml(a.iata)}">
              <div class="search-badge-pref" style="background:#0284c7;color:#fff">✈️</div>
              <div class="search-item-info">
                <div class="search-item-title">${escapeHtml(airportName(a))} <span style="opacity:.65;font-weight:700">${escapeHtml(a.iata)}</span></div>
                <div class="search-item-sub">${escapeHtml(pref ? prefName(pref) : "")} · ${escapeHtml(airportTierLabel(a.tier))}</div>
              </div>
            </button>
          `);
        }
      }
      if (lineHits.length) {
        html.push(`<div class="search-group-title">${escapeHtml(t("rail.groupLines"))}</div>`);
        for (const l of lineHits) {
          html.push(`
            <button class="search-item" data-search-rline="${l.id}">
              <div class="search-badge-pref" style="background:${escapeHtml(l.col)};color:#fff">🚅</div>
              <div class="search-item-info">
                <div class="search-item-title">${escapeHtml(l.name)}</div>
                <div class="search-item-sub">${escapeHtml(l.op)} · ${escapeHtml(railCatLabel(l.cat))} · ${escapeHtml(t("rail.stationsCount", { n: l.stns.length }))}</div>
              </div>
            </button>
          `);
        }
      }
      if (stnHits.length) {
        html.push(`<div class="search-group-title">${escapeHtml(t("rail.groupStations"))}</div>`);
        for (const s of stnHits) {
          html.push(`
            <button class="search-item" data-search-rstn="${s.idx}">
              <div class="search-badge-pref">🚉</div>
              <div class="search-item-info">
                <div class="search-item-title">${escapeHtml(s.name)}</div>
                <div class="search-item-sub">${escapeHtml(t("rail.transfersCount", { n: s.lines.length }))}</div>
              </div>
            </button>
          `);
        }
      }
      el.searchDropdown.innerHTML = html.join("");
      el.searchDropdown.classList.remove("hidden");

      el.searchDropdown.querySelectorAll("[data-search-airport]").forEach((btn) => {
        btn.addEventListener("click", () => {
          el.searchDropdown.classList.add("hidden");
          if (el.searchWrap) el.searchWrap.classList.remove("mobile-open");
          if (el.btnMobileSearch) el.btnMobileSearch.classList.remove("active");
          selectAirport(btn.dataset.searchAirport, { pan: true });
        });
      });
      el.searchDropdown.querySelectorAll("[data-search-rline]").forEach((btn) => {
        btn.addEventListener("click", () => {
          el.searchDropdown.classList.add("hidden");
          if (el.searchWrap) el.searchWrap.classList.remove("mobile-open");
          if (el.btnMobileSearch) el.btnMobileSearch.classList.remove("active");
          selectRailLine(Number(btn.dataset.searchRline), { focus: true });
        });
      });
      el.searchDropdown.querySelectorAll("[data-search-rstn]").forEach((btn) => {
        btn.addEventListener("click", () => {
          el.searchDropdown.classList.add("hidden");
          if (el.searchWrap) el.searchWrap.classList.remove("mobile-open");
          if (el.btnMobileSearch) el.btnMobileSearch.classList.remove("active");
          selectRailStation(Number(btn.dataset.searchRstn), { pan: true });
        });
      });
      return;
    }

    const airportHits = state.compiledAirports
      .filter(
        (a) =>
          a.iata.toLowerCase().includes(q) ||
          a.icao.toLowerCase().includes(q) ||
          a.nameZh.toLowerCase().includes(q) ||
          a.nameJa.toLowerCase().includes(q) ||
          a.nameEn.toLowerCase().includes(q)
      )
      .slice(0, 5);

    const prefHits = state.prefectures
      .filter(
        (p) =>
          p.nameZh.toLowerCase().includes(q) ||
          p.nameJa.toLowerCase().includes(q) ||
          p.romaji.toLowerCase().includes(q) ||
          p.region.toLowerCase().includes(q) ||
          prefName(p).toLowerCase().includes(q) ||
          prefRegion(p).toLowerCase().includes(q)
      )
      .sort((a, b) => searchRank(q, a.nameZh, a.nameJa, a.romaji, prefName(a)) - searchRank(q, b.nameZh, b.nameJa, b.romaji, prefName(b)))
      .slice(0, 5);

    const attHits = allAttractions()
      .filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          a.nameJa.toLowerCase().includes(q) ||
          a.municipalityName.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q) ||
          a.tagline.toLowerCase().includes(q) ||
          attrName(a).toLowerCase().includes(q) ||
          attrMuni(a).toLowerCase().includes(q) ||
          attrCategory(a.category).toLowerCase().includes(q) ||
          attrTagline(a).toLowerCase().includes(q)
      )
      .slice(0, 8);

    if (!airportHits.length && !prefHits.length && !attHits.length) {
      el.searchDropdown.innerHTML = `<div class="search-empty">${escapeHtml(t("search.noResults", { query: rawQuery }))}</div>`;
      el.searchDropdown.classList.remove("hidden");
      return;
    }

    const html = [];
    if (airportHits.length) {
      html.push(`<div class="search-group-title">${escapeHtml(t("search.groupAirports"))}</div>`);
      for (const a of airportHits) {
        const pref = state.prefByCode.get(a.prefCode);
        html.push(`
          <button class="search-item" data-search-airport="${escapeHtml(a.iata)}">
            <div class="search-badge-pref" style="background:#0284c7;color:#fff">✈️</div>
            <div class="search-item-info">
              <div class="search-item-title">${escapeHtml(airportName(a))} <span style="opacity:.65;font-weight:700">${escapeHtml(a.iata)}</span></div>
              <div class="search-item-sub">${escapeHtml(pref ? prefName(pref) : "")} · ${escapeHtml(airportTierLabel(a.tier))}</div>
            </div>
          </button>
        `);
      }
    }
    if (prefHits.length) {
      html.push(`<div class="search-group-title">${escapeHtml(t("search.groupPrefectures"))}</div>`);
      for (const p of prefHits) {
        const cnt = getAttractionsByPref(p.code).length;
        const pTitle = prefName(p);
        const pSubJa = p.nameJa && p.nameJa !== pTitle ? ` <span style="opacity:.6;font-weight:400">${escapeHtml(p.nameJa)}</span>` : "";
        html.push(`
          <button class="search-item" data-search-pref="${p.code}">
            <div class="search-badge-pref">${escapeHtml(prefRegion(p).slice(0, 2))}</div>
            <div class="search-item-info">
              <div class="search-item-title">${escapeHtml(pTitle)}${pSubJa}</div>
              <div class="search-item-sub">${escapeHtml(t("search.prefSub", { tagline: prefTagline(p), n: cnt }))}</div>
            </div>
          </button>
        `);
      }
    }

    if (attHits.length) {
      html.push(`<div class="search-group-title">${escapeHtml(t("search.groupAttractions"))}</div>`);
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
              <div class="search-item-title">${escapeHtml(attrName(a))}</div>
              <div class="search-item-sub">${escapeHtml(pref ? prefName(pref) : "")} › ${escapeHtml(attrMuni(a))} · ${escapeHtml(attrCategory(a.category))}</div>
            </div>
          </button>
        `);
      }
    }

    el.searchDropdown.innerHTML = html.join("");
    el.searchDropdown.classList.remove("hidden");

    el.searchDropdown.querySelectorAll("[data-search-airport]").forEach((btn) => {
      btn.addEventListener("click", () => {
        el.searchDropdown.classList.add("hidden");
        if (el.searchWrap) el.searchWrap.classList.remove("mobile-open");
        if (el.btnMobileSearch) el.btnMobileSearch.classList.remove("active");
        selectAirport(btn.dataset.searchAirport, { pan: true });
      });
    });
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

    el.btnHome.addEventListener("click", () => {
      if (state.appMode === "railway") {
        state.selectedRailLineId = null;
        state.selectedRailLineIds.clear();
        state.selectedRailStationIdx = null;
        renderRailwayDrawer();
        updateBreadcrumb();
        updateRailHintText();
        resetToJapanCamera();
      } else if (state.appMode === "groups") {
        state.selectedGroupId = null;
        state.activeGroupMapFilterId = null;
        renderGroupModeBar();
        renderGroupsDrawer();
        focusGroupModeCamera(null, 320);
        scheduleRender();
      } else {
        returnToJapan();
      }
    });
    el.btnBackJapan.addEventListener("click", returnToJapan);
    document.querySelectorAll(".mode-tab").forEach((btn) => {
      btn.addEventListener("click", () => setAppMode(btn.dataset.appMode));
    });
    document.querySelectorAll(".rail-chip").forEach((btn) => {
      btn.addEventListener("click", () => setRailCategoryFilter(btn.dataset.railCat));
    });
    if (el.btnRailList) {
      el.btnRailList.addEventListener("click", () => {
        if (state.appMode !== "railway") return;
        state.railRouteMode = false;
        if (el.btnRailRoute) el.btnRailRoute.classList.remove("active");
        state.mode = "japan";
        el.btnFavorites.classList.remove("active");
        if (el.btnGroups) el.btnGroups.classList.remove("active");
        openDrawer();
        renderRailwayDrawer();
        updateBreadcrumb();
        scheduleRender();
      });
    }
    if (el.btnRailRoute) {
      el.btnRailRoute.addEventListener("click", () => openRailRoutePlanner());
    }
    if (el.btnGroupList) {
      el.btnGroupList.addEventListener("click", () => {
        if (state.appMode !== "groups") return;
        openDrawer();
        renderGroupsDrawer();
        scheduleRender();
      });
    }
    document.querySelectorAll(".lang-opt").forEach((btn) => {
      btn.addEventListener("click", () => switchLanguage(btn.dataset.langOpt));
    });
    document.querySelectorAll(".size-btn").forEach((btn) => {
      btn.addEventListener("click", () => applyFontSize(btn.dataset.size));
    });
    document.querySelectorAll(".font-opt").forEach((btn) => {
      btn.addEventListener("click", () => applyFontTheme(btn.dataset.fontOpt));
    });
    if (el.btnSettings && el.typoPopover) {
      el.btnSettings.addEventListener("click", (e) => {
        e.stopPropagation();
        const willOpen = el.typoPopover.classList.contains("hidden");
        el.typoPopover.classList.toggle("hidden", !willOpen);
        el.btnSettings.classList.toggle("active", willOpen);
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
      el.btnToggleIslands.querySelector("span").textContent = state.includeIslands
        ? t("map.mainlandOnly")
        : t("map.includeIslands");
      focusPrefectureCamera(state.selectedPrefCode);
    });

    if (el.btnLayerSpots) {
      el.btnLayerSpots.addEventListener("click", () => {
        state.showSpotsLayer = !state.showSpotsLayer;
        el.btnLayerSpots.classList.toggle("active", state.showSpotsLayer);
        scheduleRender();
      });
    }
    if (el.btnLayerRails) {
      el.btnLayerRails.addEventListener("click", () => {
        state.showRailsLayer = !state.showRailsLayer;
        el.btnLayerRails.classList.toggle("active", state.showRailsLayer);
        if (state.showRailsLayer && !state.railLoaded && !state.railLoading) {
          ensureRailwayDataLoaded({ silent: true }).then(() => scheduleRender());
        } else {
          scheduleRender();
        }
      });
    }
    if (el.btnLayerAirports) {
      el.btnLayerAirports.addEventListener("click", () => {
        state.showAirportsLayer = !state.showAirportsLayer;
        el.btnLayerAirports.classList.toggle("active", state.showAirportsLayer);
        if (!state.showAirportsLayer && state.selectedAirportIata) {
          state.selectedAirportIata = null;
        }
        scheduleRender();
      });
    }
    if (el.btnLassoDraw) {
      el.btnLassoDraw.addEventListener("click", () => {
        if (state.lassoMode || state.lassoPath2d) clearLasso({ closePanel: true });
        else startLassoDraw();
      });
    }
    if (el.btnLassoRedraw) el.btnLassoRedraw.addEventListener("click", () => startLassoDraw());
    if (el.btnLassoClear) el.btnLassoClear.addEventListener("click", () => clearLasso({ closePanel: true }));
    if (el.btnPickGpsCancel) el.btnPickGpsCancel.addEventListener("click", () => cancelMapGpsPick());

    el.btnZoomIn.addEventListener("click", () => {
      const insets = getViewportInsets(!el.drawer.classList.contains("closed"));
      zoomAroundPoint(1.45, (stageWidth - insets.right) / 2, insets.top + (stageHeight - insets.top - insets.bottom) / 2, true);
    });
    el.btnZoomOut.addEventListener("click", () => {
      const insets = getViewportInsets(!el.drawer.classList.contains("closed"));
      zoomAroundPoint(0.68, (stageWidth - insets.right) / 2, insets.top + (stageHeight - insets.top - insets.bottom) / 2, true);
    });
    el.btnZoomReset.addEventListener("click", () => {
      if (state.appMode === "groups") {
        focusGroupModeCamera(state.activeGroupMapFilterId, 340);
      } else if (state.appMode === "railway") {
        resetToJapanCamera(320);
      } else if (state.mode === "prefecture" && state.selectedPrefCode) {
        focusPrefectureCamera(state.selectedPrefCode);
      } else {
        setRegionFilter("all");
      }
    });

    document.querySelectorAll(".region-chip").forEach((btn) => {
      btn.addEventListener("click", () => setRegionFilter(btn.dataset.region));
    });

    el.btnDrawerClose.addEventListener("click", () => {
      if (state.mode === "favorites") leaveFavoritesPanel();
      else closeDrawer();
    });

    if (el.btnGroups) {
      el.btnGroups.addEventListener("click", () => {
        if (state.appMode === "groups") {
          openDrawer();
          renderGroupsDrawer();
        } else {
          setAppMode("groups");
        }
      });
    }

    if (el.btnClearGroupFilter) {
      el.btnClearGroupFilter.addEventListener("click", () => setGroupMapFilter(null));
    }

    // Google Auth & Group Modals Events
    if (el.btnAuthSignIn) {
      el.btnAuthSignIn.addEventListener("click", () => openAuthModal());
    }
    if (el.btnAuthProfile && el.authDropdown) {
      el.btnAuthProfile.addEventListener("click", (e) => {
        e.stopPropagation();
        el.authDropdown.classList.toggle("hidden");
      });
    }
    if (el.btnAuthOpenGroups) {
      el.btnAuthOpenGroups.addEventListener("click", () => {
        el.authDropdown.classList.add("hidden");
        state.selectedGroupId = null;
        setAppMode("groups");
      });
    }
    if (el.btnAuthFeedback) {
      el.btnAuthFeedback.addEventListener("click", () => {
        el.authDropdown.classList.add("hidden");
        openFeedbackModal();
      });
    }
    if (el.btnSettingsFeedback) {
      el.btnSettingsFeedback.addEventListener("click", () => {
        if (el.typoPopover) el.typoPopover.classList.add("hidden");
        if (el.btnSettings) el.btnSettings.classList.remove("active");
        openFeedbackModal();
      });
    }
    if (el.btnAuthAdmin) {
      el.btnAuthAdmin.addEventListener("click", () => {
        el.authDropdown.classList.add("hidden");
        openAdminDashboard();
      });
    }
    if (el.btnFeedbackClose) el.btnFeedbackClose.addEventListener("click", closeFeedbackModal);
    if (el.btnFeedbackCancel) el.btnFeedbackCancel.addEventListener("click", closeFeedbackModal);
    if (el.feedbackBackdrop) {
      el.feedbackBackdrop.addEventListener("click", (e) => {
        if (e.target === el.feedbackBackdrop) closeFeedbackModal();
      });
    }
    document.querySelectorAll("[data-fb-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.feedbackCategory = btn.dataset.fbCat;
        syncFeedbackFormUI();
      });
    });
    document.querySelectorAll("[data-star]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.feedbackRating = Number(btn.dataset.star);
        syncFeedbackFormUI();
      });
    });
    if (el.fbMessage) {
      el.fbMessage.addEventListener("input", syncFeedbackFormUI);
    }
    if (el.feedbackForm) {
      el.feedbackForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!window.FirebaseClient || !state.user) return;
        const msg = (el.fbMessage ? el.fbMessage.value : "").trim();
        if (el.fbErrorBox) el.fbErrorBox.classList.add("hidden");
        if (el.fbSuccessBox) el.fbSuccessBox.classList.add("hidden");
        if (msg.length < 2) {
          if (el.fbErrorBox) {
            el.fbErrorBox.textContent = t("feedback.errorMinLen");
            el.fbErrorBox.classList.remove("hidden");
          }
          return;
        }
        if (el.btnFeedbackSubmit) {
          el.btnFeedbackSubmit.disabled = true;
          el.btnFeedbackSubmit.textContent = t("feedback.submitting");
        }
        try {
          const lang = i18n() ? i18n().getLang() : "zh-TW";
          await window.FirebaseClient.submitFeedback({
            category: state.feedbackCategory,
            rating: state.feedbackRating,
            message: msg,
            pageContext: `${state.appMode} / ${lang}`,
          });
          if (el.fbMessage) el.fbMessage.value = "";
          syncFeedbackFormUI();
          if (el.fbSuccessBox) el.fbSuccessBox.classList.remove("hidden");
          setTimeout(() => closeFeedbackModal(), 1200);
        } catch (err) {
          if (el.fbErrorBox) {
            el.fbErrorBox.textContent = t("feedback.errorGeneric", { msg: (err && err.message) || String(err) });
            el.fbErrorBox.classList.remove("hidden");
          }
        } finally {
          if (el.btnFeedbackSubmit) {
            el.btnFeedbackSubmit.disabled = false;
            el.btnFeedbackSubmit.textContent = t("feedback.submitBtn");
          }
        }
      });
    }
    if (el.btnAdminClose) el.btnAdminClose.addEventListener("click", closeAdminDashboard);
    if (el.btnAdminRefresh) el.btnAdminRefresh.addEventListener("click", loadAdminDashboard);
    if (el.adminBackdrop) {
      el.adminBackdrop.addEventListener("click", (e) => {
        if (e.target === el.adminBackdrop) closeAdminDashboard();
      });
    }
    if (el.btnAuthSignOut) {
      el.btnAuthSignOut.addEventListener("click", async () => {
        el.authDropdown.classList.add("hidden");
        if (window.FirebaseClient) {
          await window.FirebaseClient.signOutUser().catch((err) => console.error(err));
        }
      });
    }
    if (el.btnAuthModalClose) el.btnAuthModalClose.addEventListener("click", closeAuthModal);
    if (el.authModalBackdrop) {
      el.authModalBackdrop.addEventListener("click", (e) => {
        if (e.target === el.authModalBackdrop) closeAuthModal();
      });
    }
    if (el.btnGoogleContinue) {
      el.btnGoogleContinue.addEventListener("click", handleGoogleSignIn);
    }

    if (el.btnGroupFormClose) el.btnGroupFormClose.addEventListener("click", closeGroupFormModal);
    if (el.btnGroupFormCancel) el.btnGroupFormCancel.addEventListener("click", closeGroupFormModal);
    if (el.groupFormBackdrop) {
      el.groupFormBackdrop.addEventListener("click", (e) => {
        if (e.target === el.groupFormBackdrop) closeGroupFormModal();
      });
    }
    if (el.groupForm) {
      el.groupForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!window.FirebaseClient || !state.user) return;
        const name = el.gfName.value.trim();
        if (!name) return;
        const note = el.gfNote.value.trim();
        const color = state.editingGroupColor || "#c0392b";
        try {
          if (state.editingGroupId) {
            await window.FirebaseClient.updateGroup(state.editingGroupId, { name, note, color });
          } else {
            await window.FirebaseClient.createGroup({ name, note, color });
          }
          closeGroupFormModal();
        } catch (err) {
          console.error(err);
          alert(err.message || "Failed to save group");
        }
      });
    }

    if (el.btnGroupPickerClose) el.btnGroupPickerClose.addEventListener("click", closeGroupPickerModal);
    if (el.groupPickerBackdrop) {
      el.groupPickerBackdrop.addEventListener("click", (e) => {
        if (e.target === el.groupPickerBackdrop) closeGroupPickerModal();
      });
    }
    if (el.gpQuickCreate) {
      el.gpQuickCreate.addEventListener("submit", async (e) => {
        e.preventDefault();
        const name = el.gpQuickInput.value.trim();
        const isBatch = state.pickerBatchMode;
        const aid = state.pickerAttractionId;
        const stnKey = state.pickerStationKey;
        if (!name || (!isBatch && !aid && !stnKey) || !window.FirebaseClient || !state.user) return;
        const palette = window.FirebaseClient.GROUP_COLORS || ["#c0392b"];
        const color = palette[state.groups.length % palette.length];
        el.gpQuickInput.value = "";
        try {
          if (isBatch) {
            await window.FirebaseClient.createGroup({
              name,
              color,
              attractionIds: Array.from(state.batchSelectedSpots),
              stationIds: Array.from(state.batchSelectedStations),
            });
          } else if (stnKey) {
            await window.FirebaseClient.createGroup({ name, color, stationIds: [stnKey] });
          } else {
            await window.FirebaseClient.createGroup({ name, color, attractionIds: [aid] });
          }
        } catch (err) {
          console.error(err);
        }
      });
    }
    if (el.btnBatchAddGroup) {
      el.btnBatchAddGroup.addEventListener("click", () => openGroupPickerModalBatch());
    }
    if (el.btnBatchClear) {
      el.btnBatchClear.addEventListener("click", () => clearBatchSelection());
    }
    if (el.btnDetailGroup) {
      el.btnDetailGroup.addEventListener("click", () => {
        if (state.activeDetailId) openGroupPickerModal(state.activeDetailId);
      });
    }

    el.btnShowAllPref.addEventListener("click", () => {
      if (!state.selectedPrefCode) return;
      state.selectedMuniCode = null;
      state.selectedMuniCodes.clear();
      state.districtClipCache = null;
      state.showAllInPref = true;
      focusPrefectureCamera(state.selectedPrefCode);
      updateBreadcrumb();
      renderDistrictChips();
      renderDrawerCards();
      scheduleRender();
    });

    el.btnFavorites.addEventListener("click", () => {
      if (state.mode === "favorites") {
        leaveFavoritesPanel();
      } else {
        renderFavoritesDrawer();
      }
    });

    // Search (debounced 100ms for smooth typing across 9,048 stations!)
    let searchTimer = 0;
    el.searchInput.addEventListener("input", (e) => {
      const val = e.target.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => renderSearchDropdown(val), 100);
    });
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
      if (el.typoPopover && !e.target.closest("#settings-wrap")) {
        el.typoPopover.classList.add("hidden");
        if (el.btnSettings) el.btnSettings.classList.remove("active");
      }
      if (el.authDropdown && !e.target.closest("#auth-wrap")) {
        el.authDropdown.classList.add("hidden");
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
        if (imgs.length) openLightbox(imgs, attrName(att), 0);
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
    if (el.btnCfPickMap) el.btnCfPickMap.addEventListener("click", () => enterMapGpsPickMode());
    if (el.btnCfGeoSearch) el.btnCfGeoSearch.addEventListener("click", () => lookupGpsByName());
    if (el.btnCfGpsClear) {
      el.btnCfGpsClear.addEventListener("click", () => {
        if (el.cfGpsPaste) el.cfGpsPaste.value = "";
        setCfGpsCoords(null, null);
      });
    }
    if (el.cfGpsPaste) {
      el.cfGpsPaste.addEventListener("input", () => {
        const parsed = parseGpsString(el.cfGpsPaste.value);
        if (parsed) {
          setCfGpsCoords(parsed.lat, parsed.lon, t("gps.statusParsed", { lat: parsed.lat.toFixed(6), lon: parsed.lon.toFixed(6) }));
        }
      });
    }
    const syncManualLatLon = () => {
      const lat = el.cfLat && el.cfLat.value.trim() !== "" ? parseFloat(el.cfLat.value) : null;
      const lon = el.cfLon && el.cfLon.value.trim() !== "" ? parseFloat(el.cfLon.value) : null;
      if (lat == null || lon == null) {
        if (el.cfGpsStatus) {
          el.cfGpsStatus.className = "cf-gps-status";
          el.cfGpsStatus.textContent = t("gps.statusEmpty");
        }
      } else if (lat < 20 || lat > 46 || lon < 122 || lon > 154) {
        if (el.cfGpsStatus) {
          el.cfGpsStatus.className = "cf-gps-status err";
          el.cfGpsStatus.textContent = t("gps.statusOutOfJapan");
        }
      } else if (el.cfGpsStatus) {
        el.cfGpsStatus.className = "cf-gps-status ok";
        el.cfGpsStatus.textContent = t("gps.statusSet", { lat: lat.toFixed(6), lon: lon.toFixed(6) });
      }
    };
    if (el.cfLat) el.cfLat.addEventListener("input", syncManualLatLon);
    if (el.cfLon) el.cfLon.addEventListener("input", syncManualLatLon);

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
    });

    // Keyboard Shortcuts
    document.addEventListener("keydown", (e) => {
      if (!el.lightbox.classList.contains("hidden")) {
        if (e.key === "Escape") closeLightbox();
        else if (e.key === "ArrowLeft") stepLightbox(-1);
        else if (e.key === "ArrowRight") stepLightbox(1);
        return;
      }
      if (el.adminBackdrop && !el.adminBackdrop.classList.contains("hidden")) {
        if (e.key === "Escape") closeAdminDashboard();
        return;
      }
      if (el.feedbackBackdrop && !el.feedbackBackdrop.classList.contains("hidden")) {
        if (e.key === "Escape") closeFeedbackModal();
        return;
      }
      if (el.authModalBackdrop && !el.authModalBackdrop.classList.contains("hidden")) {
        if (e.key === "Escape") closeAuthModal();
        return;
      }
      if (el.groupFormBackdrop && !el.groupFormBackdrop.classList.contains("hidden")) {
        if (e.key === "Escape") closeGroupFormModal();
        return;
      }
      if (el.groupPickerBackdrop && !el.groupPickerBackdrop.classList.contains("hidden")) {
        if (e.key === "Escape") closeGroupPickerModal();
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
      if (e.key === "Escape") {
        if (state.pickingGpsForCustom) {
          cancelMapGpsPick();
        } else if (state.lassoMode || state.lassoPath2d) {
          clearLasso({ closePanel: true });
        } else if (state.batchSelectedSpots.size > 0 || state.batchSelectedStations.size > 0) {
          clearBatchSelection();
        } else if (state.mode === "favorites") {
          leaveFavoritesPanel();
        } else if (state.appMode === "railway" && state.selectedRailLineIds.size > 0) {
          state.selectedRailLineId = null;
          state.selectedRailLineIds.clear();
          state.selectedRailStationIdx = null;
          renderRailwayDrawer();
          updateBreadcrumb();
          updateRailHintText();
          scheduleRender();
        } else if (state.appMode !== "attractions") {
          closeDrawer();
        } else if (state.selectedPrefCodes.size > 0) {
          returnToJapan();
        } else if (state.mode !== "japan") {
          returnToJapan();
        }
      }
    });

    if (el.tripImportInput) {
      el.tripImportInput.addEventListener("change", () => {
        const f = el.tripImportInput.files && el.tripImportInput.files[0];
        if (f) handleTripJsonFile(f);
      });
    }
    window.addEventListener("hashchange", checkSharedTripFromHash);

    // Responsive Resize
    let resizeTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (!state.rawPrefGeo) return;
        // The projection depends on the viewport, so remember geographic positions before it changes
        cancelCameraAnim();
        const { k, tx, ty } = state.cam;
        const isHomeView = Math.abs(k - 1) < 0.01 && Math.abs(tx) < 1 && Math.abs(ty) < 1;
        const centerGeo = unproject((stageWidth / 2 - tx) / k, (stageHeight / 2 - ty) / k);
        const groundScale = projParams.scale * k;
        const lassoGeo = state.lassoPoints.map(([x, y]) => unproject(x, y));

        setupCanvas();
        computeProjection(state.rawPrefGeo);
        state.districtClipCache = null;
        state.groupMapItemsCache = null;
        state.railSpotsCache = null;
        compileAllPrefectures();
        if (state.railLoaded) compileAllRailways();
        if (lassoGeo.length) {
          state.lassoPoints = lassoGeo.map(([lon, lat]) => project(lon, lat));
          if (state.lassoPath2d && rebuildLassoGeometryFromPoints() && state.lassoResults) computeLassoResults();
        }
        if (state.appMode === "railway" && state.selectedRailLineId != null) {
          const l = state.railCompiledById.get(state.selectedRailLineId);
          if (l) zoomToBbox(l.bbox, { drawerOpen: !el.drawer.classList.contains("closed"), padding: 48, duration: 0 });
          else renderFrame();
        } else if (state.appMode === "attractions" && state.mode === "prefecture" && state.selectedPrefCode && !state.selectedMuniCode) {
          focusPrefectureCamera(state.selectedPrefCode, 0);
        } else if (state.appMode === "attractions" && state.mode === "japan" && state.selectedPrefCodes.size > 0) {
          focusMultiSelectedPrefs(0);
        } else if (isHomeView) {
          state.cam = { k: 1, tx: 0, ty: 0 };
          renderFrame();
        } else {
          // Keep looking at the same place at the same scale
          const nk = groundScale / projParams.scale;
          const [cx, cy] = project(centerGeo[0], centerGeo[1]);
          state.cam = { k: nk, tx: stageWidth / 2 - cx * nk, ty: stageHeight / 2 - cy * nk };
          renderFrame();
        }
      }, 150);
    });
  }

  /* -------------------- Bootstrap -------------------- */
  async function init() {
    try {
      const [prefGeo, prefs, attractions, airports, userStore] = await Promise.all([
        fetch("./data/prefectures_light.geojson").then((r) => r.json()),
        fetch("./data/prefectures.json?v=1798477513").then((r) => r.json()),
        fetch("./data/attractions.json?v=1798477513").then((r) => r.json()),
        fetch("./data/airports.json?v=1798477513").then((r) => r.json()).catch(() => []),
        Promise.resolve(loadWebStore()),
      ]);

      state.rawPrefGeo = prefGeo;
      state.prefectures = prefs;
      prefs.forEach((p) => state.prefByCode.set(p.code, p));
      state.baseAttractions = attractions;
      state.rawAirports = Array.isArray(airports) ? airports : [];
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

      if (window.I18N) {
        await window.I18N.init();
        window.I18N.onChange(() => {
          syncLangControlsUI();
          refreshAllDynamicUI();
        });
      }
      syncLangControlsUI();
      initFirebaseBridge();

      setupCanvas();
      computeProjection(prefGeo);
      compileAllPrefectures();
      renderFrame();
      bindEvents();
      checkSharedTripFromHash();

      // Re-render Canvas cleanly once offline webfonts finish loading
      if (document.fonts) {
        document.fonts.ready.then(() => scheduleRender());
        document.fonts.addEventListener("loadingdone", () => scheduleRender());
      }

      // Expose light helper for diagnostics/testing
      window.__japanMap = {
        getState: () => ({
          appMode: state.appMode,
          mode: state.mode,
          pref: state.selectedPrefCode,
          multiPrefs: Array.from(state.selectedPrefCodes),
          muni: state.selectedMuniCode,
          railLoaded: state.railLoaded,
          railLines: state.railCompiledLines.length,
          railStations: state.railCompiledStations.length,
          selectedRailLineId: state.selectedRailLineId,
          railRouteMode: state.railRouteMode,
          routeVariants: state.routeVariants.length,
          cam: { ...state.cam },
          prefCount: state.prefItems.length,
          pinCount: state.activePins.length,
          airportCount: state.compiledAirports.length,
          labelBoxCount: state.renderedLabelBoxes.length,
          labelBoxes: state.renderedLabelBoxes.slice(0, 20),
        }),
        selectAirport,
        encodeSharePayload,
        openSharedTrip,
        exitSharedTrip,
        setAppMode,
        selectRailLine,
        selectRailStation,
        setRailCategoryFilter,
        openRailRoutePlanner,
        clearRailRoute,
        selectPrefecture,
        togglePrefMultiSelect,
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
