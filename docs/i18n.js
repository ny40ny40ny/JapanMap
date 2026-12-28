/* ============================================================
   日本旅圖 JapanMap Explorer — Multilingual (i18n) Engine
   Supports: zh-TW (繁體中文, default) · en (English) · ja (日本語)
   Compatible with desktop (/data/...) and GitHub Pages (./data/...)
   ============================================================ */
(() => {
  "use strict";

  const STORAGE_KEY = "japanmap_lang";

  const LANGS = [
    { code: "zh-TW", label: "繁中", fullLabel: "繁體中文", htmlLang: "zh-Hant" },
    { code: "en", label: "EN", fullLabel: "English", htmlLang: "en" },
    { code: "ja", label: "日本語", fullLabel: "日本語", htmlLang: "ja" },
  ];

  const VALID_CODES = new Set(LANGS.map((l) => l.code));

  const UI = {
    "zh-TW": {
      app: {
        title: "日本旅圖 — 互動式日本旅遊地圖",
        brandSeal: "日",
        brandTitle: "日本旅圖",
        brandSubtitle: "JAPAN INTERACTIVE ATLAS",
        homeTitle: "返回全日本視角",
      },
      breadcrumb: {
        ariaLabel: "導覽路徑",
        japan: "全日本 47 都道府縣",
        favorites: "我的收藏景點",
        groups: "我的景點群組",
      },
      search: {
        placeholder: "搜尋縣市、子行政區或景點（如：京都、清水寺、富士山）...",
        clear: "清除搜尋",
        btnTitle: "搜尋景點或縣市",
        ariaLabel: "搜尋",
        noResults: "找不到符合「{query}」的縣市或景點",
        groupPrefectures: "都道府縣",
        groupMunicipalities: "子行政區",
        groupAttractions: "景點",
        groupAirports: "日本機場",
        prefSub: "{tagline} · {n} 處景點",
      },
      font: {
        switcherTitle: "切換介面與地圖字體風格",
        styleAria: "字體風格",
        sizeAria: "字體大小",
        sizeTitle: "切換字體大小（小 / 中 / 大）",
        mobileBtnTitle: "語言與字體設定",
        icon: "字",
        editorial: "旅誌明朝",
        wenkai: "溫潤文楷",
        rounded: "日系圓體",
        sizeSm: "小",
        sizeMd: "中",
        sizeLg: "大",
        labelLang: "語言",
        labelSize: "字體大小",
        labelStyle: "字體風格",
      },
      regions: {
        all: "全部地區",
        hokkaido: "北海道",
        tohoku: "東北",
        kanto: "關東",
        chubu: "中部",
        kinki: "近畿",
        chugoku: "中國",
        shikoku: "四國",
        kyushu: "九州・沖繩",
      },
      categories: {
        "歷史文化": "歷史文化",
        "自然風景": "自然風景",
        "城市地標": "城市地標",
        "溫泉療癒": "溫泉療癒",
        "美食街區": "美食街區",
        "海島秘境": "海島秘境",
        "主題樂園": "主題樂園",
        "私房景點": "私房景點",
        "自訂景點": "自訂景點",
      },
      map: {
        ariaLabel: "互動式日本地圖",
        loading: "正在繪製日本 47 都道府縣與 1,900+ 行政區地圖…",
        loadError: "地圖資料載入失敗：{msg}",
        backJapan: "返回全日本",
        backJapanTitle: "返回全日本視角 (Esc)",
        includeIslands: "含離島全景",
        mainlandOnly: "僅看本島",
        toggleIslandsTitle: "切換本島聚焦 / 含離島全景",
        zoomIn: "放大",
        zoomOut: "縮小",
        zoomReset: "重設視角",
        loadFailed: "地圖資料載入失敗，請檢查網路後再試一次",
        hintJapan: "點選任一都道府縣放大檢視子行政區，滾輪可自由縮放拖曳",
        hintJapanMobile: "點擊任一都道府縣探索景點，雙指可縮放拖曳",
        hintPref: "已放大「{name}」— 點擊地圖上任一子行政區顯示景點字卡（橘色標記代表收錄精選景點）",
        hintMuni: "已選取「{name}」— 點擊右側景點字卡可進入完整說明頁面與相簿",
        okinawaInsetTitle: "沖繩縣 Okinawa",
        okinawaInsetTitleCompact: "沖繩縣",
        okinawaInsetSub: "精選 {n} 個景點 · 點擊放大",
        okinawaInsetSubCompact: "{n} 處景點 · 點擊",
        tooltipPrefBadge: "精選 {n} 個景點 · 點擊放大探索",
        tooltipSwitchToRail: "🚅 點擊切換至鐵路模式檢視路線",
        tooltipSwitchToRailStn: "🚉 點擊檢視車站資訊、周邊景點與收藏",
        backToDistrict: "返回行政區",
        multiCtrlTip: "提示：按住 Ctrl 鍵點擊可多選區域",
        tooltipMuniBadge: "★ {n} 個景點字卡 · 點擊查看",
        tooltipMuniEmpty: "點擊探索 / 新增自訂景點",
      },
      drawer: {
        defaultKicker: "地區探索",
        defaultTitle: "請選擇都道府縣",
        closeTitle: "關閉側欄",
        sheetExpand: "展開全部",
        sheetHalf: "恢復半屏",
        sheetPeek: "收合看地圖",
        sheetShowList: "展開列表",
        prefHeader: "{region}地區 · 縣廳 {capital}",
        featuredMunis: "精選子行政區",
        viewAllPref: "檢視全縣 ({n})",
        allPrefCount: "全縣共 {n} 處",
        viewAllPrefDefault: "檢視全縣景點",
        prefListHeading: "✨ {name} 全縣精選景點（{n}）",
        prefListTip: "點選左側地圖上任一子行政區可篩選該區景點字卡，或直接點選下方任一字卡瀏覽完整景點說明與相簿。",
        muniListHeading: "📍 {name} 景點字卡（{n}）",
        muniAddBtn: "＋ 新增景點",
        multiPrefsTitle: "已多選 {n} 個都道府縣",
        multiMunisTitle: "已多選 {n} 個子行政區",
        multiFocusBtn: "聚焦所選區域",
        multiClearBtn: "清除多選",
        multiSpotsHeading: "所選區域精選景點（{n}）",
        multiCtrlHint: "按住 Ctrl 鍵點擊地圖或上方標籤可增減多選",
        muniEmptyTitle: "「{name}」目前尚未收錄預設景點",
        muniEmptyDesc: "您可以點選地圖上有橘色標記的子行政區瀏覽精選景點，或立即新增您私藏的旅遊景點與相片到此行政區！",
        muniEmptyAddBtn: "＋ 新增景點至 {name}",
        photoCount: "📷 {n} 張相片",
        cardCta: "查看完整說明與其他圖片",
        favAddTitle: "加入收藏",
        favRemoveTitle: "取消收藏",
      },
      detail: {
        back: "返回景點字卡",
        addPhoto: "＋ 新增我的相片",
        favAdd: "收藏景點",
        favAdded: "已收藏",
        deleteCustom: "刪除自訂景點",
        deleteConfirm: "確定要刪除這個自訂景點嗎？",
        zoomHint: "🔍 點擊放大檢視相片",
        sectionIntro: "景點介紹",
        sectionHighlights: "必看亮點",
        sectionInfo: "旅遊實用資訊",
        labelAccess: "🚃 交通方式",
        labelSeason: "🌸 推薦季節",
        labelHours: "🕒 開放時間",
        fallbackAccess: "依當地交通資訊",
        fallbackSeason: "四季皆宜",
        fallbackHours: "依現場公告",
        sectionGallery: "其他圖片與實景相簿",
        galleryEmpty: "尚無相片",
        galleryEmptyHint: "點擊右上角「＋ 新增我的相片」可從電腦匯入景點圖片。",
        galleryCount: "共 {total} 張相片（含 {other} 張其他視角圖片，點擊可放大）",
        coverLabel: "封面主圖",
        photoLabel: "實景圖 {n}",
        lbClose: "關閉 (Esc)",
        lbPrev: "上一張 (←)",
        lbNext: "下一張 (→)",
      },
      favorites: {
        btnLabel: "收藏",
        btnTitle: "檢視已收藏景點",
        kicker: "MY TRAVEL WISHLIST",
        title: "我的收藏景點",
        subtitle: "已收藏 {n} 個日本必訪景點",
        emptyTitle: "尚未收藏任何景點",
        emptyDesc: "在地圖中探索各都道府縣與子行政區，點擊景點字卡上的愛心即可加入您的專屬日本旅行清單！",
      },
      custom: {
        kicker: "新增景點",
        title: "新增景點至子行政區",
        nameLabel: "景點名稱 *",
        namePlaceholder: "例如：淺草文化觀光中心",
        nameJaLabel: "日文名稱（選填）",
        nameJaPlaceholder: "例如：浅草文化観光センター",
        categoryLabel: "分類標籤",
        taglineLabel: "一句話亮點",
        taglinePlaceholder: "簡短描述這個景點的特色",
        descLabel: "詳細介紹",
        descPlaceholder: "寫下這個景點的故事、遊玩建議或個人心得...",
        accessLabel: "交通方式",
        accessPlaceholder: "例如：地鐵站步行 5 分鐘",
        hoursLabel: "推薦季節 / 開放時間",
        hoursPlaceholder: "例如：09:00–17:00",
        photosLabel: "景點圖片（可多選本機照片）",
        pickPhotosBtn: "📁 選擇本機圖片",
        noPhotosHint: "尚未選擇圖片（可選填，亦可稍後再新增）",
        cancel: "取消",
        save: "儲存景點",
        desktopOnlyAlert: "請在 Windows 桌面版應用程式中使用本機圖片選擇功能。",
        storageFullAlert: "瀏覽器本機儲存空間已滿，建議減少上傳圖片張數。",
      },
      auth: {
        signInGoogle: "Google 登入",
        signInShort: "登入",
        signOut: "登出",
        signingIn: "登入中…",
        modalTitle: "使用 Google 帳號登入",
        modalDesc: "登入後即可建立個人專屬景點群組，將想去的景點分類收藏並自動雲端同步至所有裝置。",
        continueGoogle: "使用 Google 帳號繼續",
        onlyGoogleNote: "本服務僅支援 Google 帳號快速登入，無需另外設定密碼。",
        webviewWarning: "偵測到您正在 Threads / LINE / App 內建瀏覽器中開啟，Google 安全政策不支援內建瀏覽器登入。請點右上或右下選單，選擇「以預設瀏覽器（Chrome / Safari）開啟」後再登入。",
        popupBlocked: "登入視窗被瀏覽器封鎖，請允許彈出視窗或改用預設瀏覽器開啟後重試。",
        unauthorizedDomain: "網域「{host}」尚未加入 Firebase 授權網域清單。請至 Firebase Console → Authentication → Settings → Authorized domains 新增此網域（加入後立即生效，無需等待）。",
        errorGeneric: "登入失敗：{msg}",
        signedInAs: "已登入",
        syncing: "雲端同步中…",
        synced: "已雲端同步",
      },
      groups: {
        btnLabel: "群組",
        drawerTitle: "我的景點群組",
        drawerSubtitle: "建立專屬旅遊清單，規劃想逛的日本景點",
        createBtn: "＋ 建立新群組",
        createTitle: "建立新景點群組",
        editTitle: "編輯群組",
        nameLabel: "群組名稱",
        namePlaceholder: "例如：2026 關西賞櫻、東京美食清單",
        noteLabel: "備註（選填）",
        notePlaceholder: "記錄行程天數、季節或同行提醒…",
        colorLabel: "代表色",
        save: "儲存",
        cancel: "取消",
        delete: "刪除群組",
        deleteConfirm: "確定要刪除「{name}」群組嗎？此操作無法復原。",
        rename: "編輯",
        countSpots: "{n} 個景點",
        emptyGroups: "還沒有建立任何群組",
        emptyGroupsSub: "點擊上方「建立新群組」，把想去的日本景點分類整理起來！",
        emptySpots: "這個群組目前還沒有景點",
        emptySpotsSub: "在地圖上探索景點時，點擊「加入群組」即可收藏進來。",
        addToGroup: "加入群組",
        inGroupsCount: "已加入 {n} 個群組",
        pickerTitle: "將景點加入群組",
        quickCreatePlaceholder: "輸入新群組名稱快速建立…",
        quickCreateBtn: "建立並加入",
        removeFromGroup: "移出群組",
        backToList: "返回群組列表",
        showOnMap: "在地圖上檢視",
        clearMapFilter: "結束群組地圖篩選",
        mapFilterBanner: "目前在地圖上顯示群組：{name}（{n} 個景點）",
        loginRequiredTitle: "登入以使用景點群組",
        loginRequiredSub: "使用 Google 帳號登入後，即可自由建立個人群組並將想去的景點與車站分類保存。",
        countStations: "{n} 座車站",
        countMixed: "{a} 景點 · {s} 車站",
        sectionSpots: "📍 收藏景點（{n}）",
        sectionStations: "🚉 收藏車站（{n}）",
        pickerStationTitle: "將車站加入群組",
        jumpToRailMap: "在鐵路地圖檢視",
        emptyItems: "這個群組目前還沒有景點或車站",
        emptyItemsSub: "在地圖上探索景點或車站時，點擊「加入群組」即可收藏進來。",
        allGroupsChip: "全部群組",
        openListBtn: "群組清單",
        newGroupShort: "＋ 新建",
        modeHint: "純淨群組地圖 — 點選上方群組聚焦收藏景點、車站與周邊鐵道，點擊圖釘開啟詳情",
        modeHintSignIn: "登入 Google 帳號即可在純淨地圖上檢視個人行程群組與收藏車站",
        batchAddBtn: "📁 一口氣加入群組",
        batchSelected: "已選取 {summary}",
        batchPickerTitle: "批次加入群組",
        batchSelectCard: "勾選",
        batchSelectedCard: "✓ 已勾選",
      },
      settings: {
        btnTitle: "顯示與語言設定",
      },
      modes: {
        attractions: "地區模式",
        attractionsShort: "地區",
        railway: "鐵路模式",
        railwayShort: "鐵路",
        groups: "群組模式",
        groupsShort: "群組",
      },
      layers: {
        spots: "景點",
        rails: "鐵路",
        airports: "機場",
        toggleSpotsTitle: "顯示／隱藏地圖景點圖釘",
        toggleRailsTitle: "顯示／隱藏地圖鐵道路線",
        toggleAirportsTitle: "顯示／隱藏日本商業機場",
      },
      airport: {
        kicker: "JAPAN AIRPORT",
        tierHub: "國際樞紐機場",
        tierIntl: "國際・國內機場",
        tierDom: "國內・離島機場",
        tooltipCta: "點擊查看機場介紹、聯外鐵道與周邊景點",
        focusBtn: "聚焦機場",
        explorePrefBtn: "探索該縣市",
        backBtn: "關閉",
        accessHeading: "聯外鐵道／最近車站（{n}）",
        accessLoading: "正在載入聯外鐵道資料…",
        accessEmpty: "8 公里內無鐵道車站（建議搭乘機場接駁巴士或租車）",
        nearbyHeading: "周邊精選景點（{n}）",
        wikiLoading: "正在載入機場照片與簡介…",
        wikiNone: "暫無維基百科機場簡介",
      },
      share: {
        copyLinkBtn: "🔗 複製分享連結",
        exportJsonBtn: "📥 匯出 JSON",
        exportKmlBtn: "🗺️ 匯出 KML",
        importJsonBtn: "📤 匯入行程／景點",
        exportAllBtn: "📥 匯出全部備份 (.json)",
        linkCopied: "✓ 已複製分享連結！朋友打開就能直接在地圖檢視行程（無需登入）",
        linkCopyPrompt: "請複製以下行程分享連結傳給朋友：",
        emptyToShare: "目前清單內還沒有景點或車站可以分享喔！",
        exportedJson: "✓ 已匯出行程與個人景點 JSON 檔（{spots} 景點 · {stns} 車站）",
        exportedKml: "✓ 已匯出 Google Maps KML 檔（可匯入 Google 我的地圖）",
        sharedKicker: "SHARED TRIP · 好友分享行程",
        sharedBy: "由 {author} 分享",
        sharedDefaultTitle: "好友分享的日本行程",
        sharedDefaultAuthor: "旅伴",
        myFavsTitle: "我的日本收藏景點",
        saveToGroupBtn: "📁 複製成我的群組",
        saveToFavsBtn: "❤️ 全部加入收藏",
        exitSharedBtn: "✕ 結束檢視",
        savedToGroupToast: "✓ 已將「{name}」複製到你的群組！",
        savedToFavsToast: "✓ 已將 {n} 個景點加入你的收藏！",
        importedPreviewToast: "✓ 已載入「{name}」（{spots} 景點 · {stns} 車站），可直接在地圖檢視或存成群組",
        importedBackupToast: "✓ 已匯入 {favs} 筆收藏與 {cust} 筆個人景點",
        importInvalid: "檔案格式不正確，請選擇由日本旅圖匯出的 .json 檔案。",
        sharedLinkInvalid: "分享連結資料已損毀或不完整，無法開啟。",
        sharedModeBarTag: "🎁 好友分享：{name}",
        customSpotCount: "含 {n} 處自訂私房景點",
      },
      gps: {
        sectionTitle: "📍 精準 GPS 定位（建議填寫，圖釘將精準標示於地圖）",
        pickOnMap: "📍 地圖點選",
        searchByName: "🔍 依名稱搜尋",
        searching: "搜尋中…",
        pastePlaceholder: "貼上 Google Maps 網址或座標（如：35.0116, 135.7681）將自動解析",
        latLabel: "緯度 Lat",
        lonLabel: "經度 Lon",
        statusEmpty: "未設定精準座標時將暫以行政區中心點標示",
        statusSet: "✓ 已設定精準 GPS 座標：{lat}, {lon}",
        statusParsed: "✓ 已自動解析座標：{lat}, {lon}",
        statusNotFound: "找不到「{q}」的日本座標，請改用「📍 地圖點選」或貼上 Google Maps 網址",
        statusOutOfJapan: "座標超出日本範圍（緯度 20–46，經度 122–154）",
        pickBanner: "請在地圖上直接點擊景點的精準位置（可先縮放平移）",
        cancel: "取消",
      },
      lasso: {
        btnLabel: "圈選範圍",
        btnTitle: "用筆在地圖上框選任意範圍，檢視圈內景點、車站與鐵路",
        drawPrompt: "在地圖上按住並畫一圈，放開即可檢視圈選範圍內的景點與鐵路",
        activeSummary: "已框選範圍：{spots} 景點 · {lines} 路線 · {stns} 車站",
        redraw: "重新畫圈",
        clear: "✕ 清除",
        drawerKicker: "CUSTOM LASSO REGION",
        drawerTitle: "自訂圈選範圍",
        drawerSub: "範圍內共有 {spots} 個景點 · {lines} 條鐵路 · {stns} 座車站",
        focusBtn: "聚焦框選範圍",
        batchAllBtn: "📁 全部勾選加入群組",
        tabSpots: "📍 景點（{n}）",
        tabLines: "🚅 鐵路（{n}）",
        tabStations: "🚉 車站（{n}）",
        emptySpots: "這個圈選範圍內目前沒有收錄景點",
        emptyLines: "這個圈選範圍內沒有行經營運鐵道",
        emptyStations: "這個圈選範圍內沒有營運車站",
      },
      rail: {
        loading: "正在載入全日本 607 條營運軌道與 9,048 座車站資料…",
        searchPlaceholder: "搜尋日本任一營運路線或車站（如：東海道新幹線、山手線、ゆいレール、新宿）...",
        noResults: "找不到符合「{query}」的鐵道路線或車站",
        groupLines: "營運軌道路線",
        groupStations: "車站",
        filterAll: "全部軌道",
        filterShinkansen: "新幹線",
        filterJr: "JR 在來線",
        filterSubway: "地下鐵",
        filterPrivate: "私鐵",
        filterThird: "第三部門",
        filterTram: "路面・單軌・纜車",
        catShinkansen: "新幹線",
        catJr: "JR 在來線",
        catSubway: "地下鐵 / 公營",
        catPrivate: "民營私鐵",
        catThird: "第三部門鐵道",
        catTram: "路面・單軌・纜車",
        rc11: "JR 鐵道",
        rc12: "普通鐵道",
        rc13: "鋼索鐵道（纜車）",
        rc14: "懸垂式單軌電車",
        rc15: "跨座式單軌電車",
        rc16: "新交通（AGT）",
        rc17: "無軌電車",
        rc21: "路面電車",
        rc22: "懸垂式單軌",
        rc23: "跨座式單軌",
        rc24: "新交通系統",
        rc25: "磁浮鐵道",
        hintOverview: "已載入全日本 {lines} 條營運軌道與 {stations} 座車站 — 點擊任一路線或縮放查看車站",
        hintLine: "已選取「{name}」（{n} 站）— 點擊車站可查看轉乘路線與周邊景點",
        overviewKicker: "JAPAN ALL OPERATING RAILWAYS · MLIT N02",
        overviewTitle: "全日本營運鐵道路網",
        overviewSub: "收錄 {lines} 條營運路線 · {stations} 座車站（含新幹線、JR、地鐵、私鐵、路面電車、單軌與纜車）",
        linesCount: "{n} 條路線",
        stationsCount: "{n} 站",
        transfersCount: "{n} 路線轉乘",
        focusLine: "聚焦全線",
        servicesHeading: "🚆 運行車種（{n} 種）",
        servicesPaidTag: "特急券",
        servicesPaidLegend: "🎟️ 標記表示需另購特急券／指定席券（部分列車附設付費車廂）",
        backOverview: "返回全部路線",
        tabStations: "沿線車站（{n}）",
        tabNearby: "周邊景點（{n}）",
        stationKicker: "車站與轉乘資訊",
        stationWikiLoading: "正在載入車站照片與介紹…",
        stationWikiZoom: "點擊查看大圖",
        stationWikiReadMore: "Wikipedia 完整介紹 ↗",
        stationWikiFallbackJa: "日本語 Wikipedia",
        stationWikiNone: "目前暫無此車站的百科簡介，可點擊下方查看停靠路線與周邊景點。",
        stationOpenMaps: "Google 地圖 ↗",
        stationLinesHeading: "停靠與轉乘路線（{n}）",
        stationNearbyHeading: "周邊精選景點（{n}）",
        noNearbyAtts: "此路線周邊暫無預設精選景點，可切換至「地區模式」自由探索或新增景點。",
        tooltipLineSub: "{op} · {n} 站 · 點擊查看沿線",
        tooltipStationSub: "{n} 條營運路線停靠 · 點擊查看轉乘",
        tooltipSwitchToRegion: "🗾 點擊切換至地區模式探索（{n} 個景點）",
        multiLinesTitle: "已多選 {n} 條路線",
        multiLinesSub: "共 {stns} 站 · {km} km · {atts} 個周邊景點",
        multiFocusLines: "聚焦所選路線",
        multiClearLines: "清除多選",
        multiSharedHubs: "🔀 所選路線交會轉乘站（{n}）",
        multiCtrlHint: "按住 Ctrl 鍵點擊路線可多選比較",
        openRailList: "路線總覽",
        filterLinesPlaceholder: "快速篩選目前列表中的路線或營運公司…",
        okinawaRailSub: "ゆいレール（沖繩單軌）· 點擊放大",
        routeBtn: "路線規劃",
        routeTitle: "鐵道路線規劃",
        routeSubtitle: "點選地圖任兩站或輸入站名，規劃實際搭乘路線與轉乘站（不含預估時間與票價）",
        originLabel: "起點站",
        destLabel: "終點站",
        originPlaceholder: "輸入起點車站或直接點擊地圖車站…",
        destPlaceholder: "輸入終點車站或直接點擊地圖車站…",
        setOrigin: "設為起點",
        setDest: "設為終點",
        swapBtn: "交換起訖站",
        clearRoute: "清除規劃",
        pickOnMapHint: "提示：也可以直接在左側地圖點擊任一車站設為起點／終點",
        optFastest: "推薦路線（含新幹線）",
        optNoShinkansen: "一般軌道（不含新幹線）",
        summaryTransfers: "{n} 次轉乘",
        summaryDirect: "直達免轉乘",
        summaryStops: "共 {n} 站",
        summaryDist: "約 {km} km",
        rideStops: "搭乘 {n} 站",
        showStops: "展開途經 {n} 站",
        hideStops: "收合途經車站",
        transferAt: "於「{name}」轉乘",
        walkTransfer: "站外步行換乘至「{name}」（約 {m}m）",
        noRouteFound: "找不到「{from}」至「{to}」之間相連的軌道車路線（例如離島或未聯通路線）。",
        sameStation: "起點與終點為同一車站，請選擇不同車站。",
        openGoogleMaps: "在 Google Maps 查看即時時刻表與票價 ↗",
        focusRoute: "聚焦完整路線",
        pinOrigin: "起",
        pinDest: "終",
        pinTransfer: "轉",
        filterRegionAll: "全部地區",
        filterTypeAll: "全部軌道類型",
        filterTypeStreetcar: "路面電車",
        filterTypeMonorail: "單軌電車",
        filterTypeCable: "纜車 / 鋼索鐵道",
        filterTypeAgt: "新交通 / 磁浮",
        filterOpAll: "全部營運公司",
        toggleHasAtts: "✨ 沿線有景點",
        toggleInView: "🗺️ 目前畫面內",
        resetFilters: "重設",
        sortDefault: "預設（軌道等級）",
        sortStnsDesc: "車站數：多 → 少",
        sortStnsAsc: "車站數：少 → 多",
        sortKmDesc: "路線長度：長 → 短",
        sortKmAsc: "路線長度：短 → 長",
        sortAttsDesc: "沿線景點：多 → 少",
        sortNameAsc: "名稱排序",
        emptyFilterResult: "沒有符合目前篩選條件的營運路線，請調整篩選條件或點選重設。",
      },
      feedback: {
        btnLabel: "意見回饋",
        modalKicker: "USER FEEDBACK",
        modalTitle: "提交意見回饋",
        modalSub: "您的建議將直接傳送給開發者，協助我們讓日本旅圖越來越好！",
        categoryLabel: "回饋類型",
        catSuggestion: "功能建議",
        catBug: "問題回報",
        catAttraction: "景點補充",
        catRailway: "鐵道資料",
        catOther: "其他",
        ratingLabel: "整體滿意度",
        messageLabel: "詳細意見內容 *",
        messagePlaceholder: "請分享您的使用心得、想許願的新功能、或發現的任何問題…",
        submitBtn: "送出回饋",
        submitting: "送出中…",
        successMsg: "感謝您的寶貴意見！我們已收到您的回饋。",
        errorMinLen: "請輸入至少 2 個字以上的意見內容。",
        errorGeneric: "送出失敗：{msg}",
      },
      admin: {
        btnLabel: "管理後台",
        kicker: "ADMIN DASHBOARD",
        title: "數據統計與意見回饋後台",
        refresh: "重新整理",
        loading: "正在載入雲端統計與意見回饋…",
        loadError: "載入失敗：{msg}",
        statTodayVisitors: "今日訪客（含非登入）",
        statTotalVisitors: "累積總訪客（含非登入）",
        statVisitorSub: "瀏覽 {v} 次 · 非登入 {g}",
        statTotalUsers: "總登入人數",
        statActive7d: "近 7 日活躍",
        statTotalFb: "意見回饋總數",
        statAvgRating: "平均滿意度",
        tabFeedback: "意見回饋（{n}）",
        tabUsers: "使用者清單（{n}）",
        tabTraffic: "每日流量（{n} 天）",
        trafficEmpty: "尚無訪客紀錄（正式網址開啟網頁後即自動開始累計，管理員自身不計入）",
        trafficRowMeta: "總瀏覽 {v} · 非登入 {g} · 已登入 {s}",
        statusAll: "全部",
        statusOpen: "待處理",
        statusReviewed: "已檢視",
        statusResolved: "已解決",
        deleteConfirm: "確定要刪除這則意見回饋嗎？",
        emptyFeedback: "目前沒有符合條件的意見回饋。",
        emptyUsers: "尚無使用者資料。",
        userFavs: "收藏 {n} 景點",
        userLastActive: "最後活躍：{time}",
        userJoined: "首次登入：{time}",
        tabSubmissions: "景點審核（{n}）",
        subPending: "待審核",
        subApproved: "已公開",
        subRejected: "已拒絕",
        subApproveBtn: "✅ 核准公開",
        subRejectBtn: "⛔ 拒絕",
        subEmpty: "目前沒有符合條件的社群投稿景點。",
        subDeleteConfirm: "確定要永久刪除這筆投稿景點嗎？",
      },
      community: {
        badgeApproved: "社群投稿",
        badgePending: "⏳ 待審核（僅自己可見）",
        badgeRejected: "未通過審核",
        submitNotice: "投稿景點將送交管理員審核，核准後會公開給所有使用者瀏覽（最多可選 3 張相片，自動壓縮加速載入）。",
        submittedAlert: "已送出景點投稿！待管理員核准後將公開顯示，您現在已可於地圖上預覽。",
        authorBy: "由 {name} 投稿分享",
      },
    },

    en: {
      app: {
        title: "JapanMap Explorer — Interactive Japan Travel Atlas",
        brandSeal: "日",
        brandTitle: "JapanMap",
        brandSubtitle: "JAPAN INTERACTIVE ATLAS",
        homeTitle: "Return to All Japan",
      },
      breadcrumb: {
        ariaLabel: "Breadcrumb",
        japan: "All 47 Prefectures",
        favorites: "My Favorites",
        groups: "My Groups",
      },
      search: {
        placeholder: "Search prefectures, cities, or spots (e.g. Kyoto, Kiyomizu, Mt. Fuji)...",
        clear: "Clear search",
        btnTitle: "Search spots or prefectures",
        ariaLabel: "Search",
        noResults: "No prefectures or attractions found for \"{query}\"",
        groupPrefectures: "Prefectures",
        groupMunicipalities: "Municipalities",
        groupAttractions: "Attractions",
        groupAirports: "Airports",
        prefSub: "{tagline} · {n} spots",
      },
      font: {
        switcherTitle: "Switch interface & map font style",
        styleAria: "Font style",
        sizeAria: "Font size",
        sizeTitle: "Switch font size (S / M / L)",
        mobileBtnTitle: "Language & Typography",
        icon: "Aa",
        editorial: "Editorial Serif",
        wenkai: "Classic Kai",
        rounded: "Rounded Sans",
        sizeSm: "S",
        sizeMd: "M",
        sizeLg: "L",
        labelLang: "Language",
        labelSize: "Font Size",
        labelStyle: "Font Style",
      },
      regions: {
        all: "All Regions",
        hokkaido: "Hokkaido",
        tohoku: "Tohoku",
        kanto: "Kanto",
        chubu: "Chubu",
        kinki: "Kinki",
        chugoku: "Chugoku",
        shikoku: "Shikoku",
        kyushu: "Kyushu & Okinawa",
      },
      categories: {
        "歷史文化": "History & Culture",
        "自然風景": "Nature & Scenery",
        "城市地標": "City Landmarks",
        "溫泉療癒": "Hot Springs",
        "美食街區": "Food & Districts",
        "海島秘境": "Islands & Coasts",
        "主題樂園": "Theme Parks",
        "私房景點": "Hidden Gems",
        "自訂景點": "Custom Spot",
      },
      map: {
        ariaLabel: "Interactive Map of Japan",
        loading: "Rendering 47 prefectures and 1,900+ municipalities of Japan…",
        loadError: "Failed to load map data: {msg}",
        backJapan: "All Japan",
        backJapanTitle: "Return to all-Japan view (Esc)",
        includeIslands: "Include Islands",
        mainlandOnly: "Mainland Only",
        toggleIslandsTitle: "Toggle mainland focus / include remote islands",
        zoomIn: "Zoom in",
        zoomOut: "Zoom out",
        zoomReset: "Reset view",
        loadFailed: "Map data failed to load. Check your connection and try again.",
        hintJapan: "Click any prefecture to zoom into its municipalities · Scroll to zoom, drag to pan",
        hintJapanMobile: "Tap any prefecture to explore · Pinch to zoom and drag",
        hintPref: "Viewing {name} — Click any municipality to browse spots (orange pins mark featured attractions)",
        hintMuni: "Selected {name} — Click any attraction card on the right for full details and photo gallery",
        okinawaInsetTitle: "Okinawa",
        okinawaInsetTitleCompact: "Okinawa",
        okinawaInsetSub: "{n} featured spots · Click to zoom",
        okinawaInsetSubCompact: "{n} spots · Tap",
        tooltipPrefBadge: "{n} featured spots · Click to explore",
        tooltipSwitchToRail: "🚅 Click to switch to Railway Mode",
        tooltipSwitchToRailStn: "🚉 Click to view station info, nearby spots & save",
        backToDistrict: "Back to District",
        multiCtrlTip: "Tip: Hold Ctrl / Cmd + click to multi-select",
        tooltipMuniBadge: "★ {n} attraction cards · Click to view",
        tooltipMuniEmpty: "Click to explore or add custom spot",
      },
      drawer: {
        defaultKicker: "REGION EXPLORER",
        defaultTitle: "Select a Prefecture",
        closeTitle: "Close panel",
        sheetExpand: "Expand",
        sheetHalf: "Half view",
        sheetPeek: "Show map",
        sheetShowList: "Show list",
        prefHeader: "{region} · Capital: {capital}",
        featuredMunis: "Featured Municipalities",
        viewAllPref: "View All ({n})",
        allPrefCount: "{n} spots in prefecture",
        viewAllPrefDefault: "View all spots",
        prefListHeading: "✨ Featured Spots in {name} ({n})",
        prefListTip: "Click any municipality on the map to filter spots, or select a card below to view full details and photos.",
        muniListHeading: "📍 {name} Attractions ({n})",
        muniAddBtn: "+ Add Spot",
        multiPrefsTitle: "{n} Prefectures Selected",
        multiMunisTitle: "{n} Sub-Districts Selected",
        multiFocusBtn: "Focus Selected",
        multiClearBtn: "Clear Selection",
        multiSpotsHeading: "Featured Spots in Selected Areas ({n})",
        multiCtrlHint: "Hold Ctrl / Cmd + click map or chips to add/remove",
        muniEmptyTitle: "No featured spots yet in {name}",
        muniEmptyDesc: "Click municipalities with orange pins on the map to browse featured attractions, or add your own custom spot and photos here!",
        muniEmptyAddBtn: "+ Add Spot to {name}",
        photoCount: "📷 {n} photos",
        cardCta: "View details & gallery",
        favAddTitle: "Add to favorites",
        favRemoveTitle: "Remove from favorites",
      },
      detail: {
        back: "Back to Cards",
        addPhoto: "+ Add Photo",
        favAdd: "Favorite",
        favAdded: "Favorited",
        deleteCustom: "Delete Custom Spot",
        deleteConfirm: "Delete this custom attraction?",
        zoomHint: "🔍 Click to enlarge photo",
        sectionIntro: "Overview",
        sectionHighlights: "Highlights",
        sectionInfo: "Practical Info",
        labelAccess: "🚃 Access",
        labelSeason: "🌸 Best Season",
        labelHours: "🕒 Hours",
        fallbackAccess: "Check local transit info",
        fallbackSeason: "Year-round",
        fallbackHours: "Check on-site notice",
        sectionGallery: "Photo Gallery",
        galleryEmpty: "No photos yet",
        galleryEmptyHint: "Click \"+ Add Photo\" above to add your own travel photos.",
        galleryCount: "{total} photos ({other} additional views — click to enlarge)",
        coverLabel: "Cover",
        photoLabel: "Photo {n}",
        lbClose: "Close (Esc)",
        lbPrev: "Previous (←)",
        lbNext: "Next (→)",
      },
      favorites: {
        btnLabel: "Favorites",
        btnTitle: "View saved favorites",
        kicker: "MY TRAVEL WISHLIST",
        title: "My Saved Spots",
        subtitle: "{n} saved spots across Japan",
        emptyTitle: "No saved spots yet",
        emptyDesc: "Explore prefectures and municipalities on the map and tap the heart icon on any card to build your Japan wishlist.",
      },
      custom: {
        kicker: "ADD SPOT",
        title: "Add Custom Attraction",
        nameLabel: "Attraction Name *",
        namePlaceholder: "e.g., Asakusa Culture Tourist Info Center",
        nameJaLabel: "Japanese Name (optional)",
        nameJaPlaceholder: "e.g., 浅草文化観光センター",
        categoryLabel: "Category",
        taglineLabel: "Short Tagline",
        taglinePlaceholder: "Briefly describe what makes this spot special",
        descLabel: "Description",
        descPlaceholder: "Share notes, tips, or memories about this spot...",
        accessLabel: "Access",
        accessPlaceholder: "e.g., 5-min walk from subway station",
        hoursLabel: "Best Season / Hours",
        hoursPlaceholder: "e.g., 09:00–17:00",
        photosLabel: "Photos (select one or more)",
        pickPhotosBtn: "📁 Choose Photos",
        noPhotosHint: "No photos selected yet (optional — you can add later)",
        cancel: "Cancel",
        save: "Save Spot",
        desktopOnlyAlert: "Local file picker is available in the desktop app.",
        storageFullAlert: "Browser storage is full. Please upload fewer photos.",
      },
      auth: {
        signInGoogle: "Sign in with Google",
        signInShort: "Sign in",
        signOut: "Sign out",
        signingIn: "Signing in…",
        modalTitle: "Sign in with Google",
        modalDesc: "Sign in to create personal attraction groups, organize places you want to visit, and sync automatically across all your devices.",
        continueGoogle: "Continue with Google",
        onlyGoogleNote: "Quick sign-in with your Google account only — no separate password required.",
        webviewWarning: "In-app browser detected (e.g. Threads / Instagram / LINE). Google's security policy blocks sign-in inside embedded browsers. Please tap the menu and choose \"Open in Chrome / Safari\" to sign in.",
        popupBlocked: "The sign-in popup was blocked by your browser. Please allow popups or open in your default browser and try again.",
        unauthorizedDomain: "Domain \"{host}\" is not in Firebase Authorized Domains. Add it in Firebase Console → Authentication → Settings → Authorized domains (takes effect immediately).",
        errorGeneric: "Sign-in failed: {msg}",
        signedInAs: "Signed in",
        syncing: "Syncing…",
        synced: "Synced to cloud",
      },
      groups: {
        btnLabel: "Groups",
        drawerTitle: "My Attraction Groups",
        drawerSubtitle: "Create custom trip lists and organize Japan spots to visit",
        createBtn: "+ New Group",
        createTitle: "Create New Group",
        editTitle: "Edit Group",
        nameLabel: "Group Name",
        namePlaceholder: "e.g., 2026 Kansai Sakura, Tokyo Food Spots",
        noteLabel: "Note (optional)",
        notePlaceholder: "Add trip dates, season, or travel notes…",
        colorLabel: "Color",
        save: "Save",
        cancel: "Cancel",
        delete: "Delete Group",
        deleteConfirm: "Delete the group \"{name}\"? This action cannot be undone.",
        rename: "Edit",
        countSpots: "{n} spots",
        emptyGroups: "No groups yet",
        emptyGroupsSub: "Tap \"+ New Group\" above to organize the Japanese spots you want to visit!",
        emptySpots: "No spots in this group yet",
        emptySpotsSub: "While exploring spots on the map, tap \"Add to Group\" to save them here.",
        addToGroup: "Add to Group",
        inGroupsCount: "In {n} group(s)",
        pickerTitle: "Add to Groups",
        quickCreatePlaceholder: "Type a new group name to quick-create…",
        quickCreateBtn: "Create & Add",
        removeFromGroup: "Remove",
        backToList: "All Groups",
        showOnMap: "View on Map",
        clearMapFilter: "Clear Group Filter",
        mapFilterBanner: "Showing group on map: {name} ({n} spots)",
        loginRequiredTitle: "Sign in to Use Groups",
        loginRequiredSub: "Sign in with your Google account to create personal groups and save your favorite spots & stations by trip or theme.",
        countStations: "{n} station(s)",
        countMixed: "{a} spots · {s} stations",
        sectionSpots: "📍 Saved Spots ({n})",
        sectionStations: "🚉 Saved Stations ({n})",
        pickerStationTitle: "Add Station to Groups",
        jumpToRailMap: "View on Rail Map",
        emptyItems: "No spots or stations in this group yet",
        emptyItemsSub: "While exploring spots or railway stations, tap \"Add to Group\" to save them here.",
        allGroupsChip: "All Groups",
        openListBtn: "Groups",
        newGroupShort: "+ New",
        modeHint: "Clean Group Map — pick a group above to inspect saved spots, stations & nearby railways",
        modeHintSignIn: "Sign in with Google to view your saved trip groups on a clean minimalist map",
        batchAddBtn: "📁 Add All to Group",
        batchSelected: "Selected: {summary}",
        batchPickerTitle: "Batch Add to Groups",
        batchSelectCard: "Select",
        batchSelectedCard: "✓ Selected",
      },
      settings: {
        btnTitle: "Language & Display Settings",
      },
      modes: {
        attractions: "Regions",
        attractionsShort: "Area",
        railway: "Railways",
        railwayShort: "Rail",
        groups: "Groups",
        groupsShort: "Groups",
      },
      layers: {
        spots: "Spots",
        rails: "Rail",
        airports: "Airports",
        toggleSpotsTitle: "Show / hide attraction pins on map",
        toggleRailsTitle: "Show / hide railway lines on map",
        toggleAirportsTitle: "Show / hide commercial airports on map",
      },
      airport: {
        kicker: "JAPAN AIRPORT",
        tierHub: "Major International Hub",
        tierIntl: "International / Regional",
        tierDom: "Domestic / Island",
        tooltipCta: "Click for airport overview, rail access & nearby spots",
        focusBtn: "Focus Airport",
        explorePrefBtn: "Explore Prefecture",
        backBtn: "Close",
        accessHeading: "Airport Rail Access / Nearest Stations ({n})",
        accessLoading: "Loading railway access data…",
        accessEmpty: "No rail station within 8 km (use airport shuttle bus or rental car)",
        nearbyHeading: "Nearby Attractions ({n})",
        wikiLoading: "Loading airport photo & overview…",
        wikiNone: "No Wikipedia summary available",
      },
      share: {
        copyLinkBtn: "🔗 Copy Share Link",
        exportJsonBtn: "📥 Export JSON",
        exportKmlBtn: "🗺️ Export KML",
        importJsonBtn: "📤 Import Trip / Spots",
        exportAllBtn: "📥 Export Full Backup (.json)",
        linkCopied: "✓ Share link copied! Friends can open and view on the map without signing in.",
        linkCopyPrompt: "Copy this shareable trip link for your friends:",
        emptyToShare: "No spots or stations to share yet!",
        exportedJson: "✓ Exported JSON file ({spots} spots · {stns} stations)",
        exportedKml: "✓ Exported Google Maps KML file (ready for Google My Maps)",
        sharedKicker: "SHARED TRIP",
        sharedBy: "Shared by {author}",
        sharedDefaultTitle: "Shared Japan Itinerary",
        sharedDefaultAuthor: "A Friend",
        myFavsTitle: "My Japan Favorites",
        saveToGroupBtn: "📁 Save to My Groups",
        saveToFavsBtn: "❤️ Add All to Favorites",
        exitSharedBtn: "✕ Exit Preview",
        savedToGroupToast: "✓ Saved \"{name}\" to your groups!",
        savedToFavsToast: "✓ Added {n} spots to your favorites!",
        importedPreviewToast: "✓ Loaded \"{name}\" ({spots} spots · {stns} stations) on the map",
        importedBackupToast: "✓ Imported {favs} favorites and {cust} personal spots",
        importInvalid: "Invalid file format. Please select a .json file exported from Japan Travel Atlas.",
        sharedLinkInvalid: "This share link appears invalid or incomplete.",
        sharedModeBarTag: "🎁 Shared: {name}",
        customSpotCount: "Includes {n} custom personal spots",
      },
      gps: {
        sectionTitle: "📍 Exact GPS Coordinates (recommended for accurate map pin)",
        pickOnMap: "📍 Pick on Map",
        searchByName: "🔍 Lookup Name",
        searching: "Searching…",
        pastePlaceholder: "Paste Google Maps URL or coordinates (e.g. 35.0116, 135.7681)",
        latLabel: "Latitude",
        lonLabel: "Longitude",
        statusEmpty: "Falls back to district center if left blank",
        statusSet: "✓ Exact GPS set: {lat}, {lon}",
        statusParsed: "✓ Parsed coordinates: {lat}, {lon}",
        statusNotFound: "Could not find \"{q}\" in Japan — try \"Pick on Map\" or paste a Google Maps URL",
        statusOutOfJapan: "Coordinates outside Japan bounds (Lat 20–46, Lon 122–154)",
        pickBanner: "Click directly on the map to place the exact pin (you may zoom/pan first)",
        cancel: "Cancel",
      },
      lasso: {
        btnLabel: "Lasso",
        btnTitle: "Draw a freehand loop on the map to view spots, stations & railways inside",
        drawPrompt: "Press and draw a loop on the map — release to inspect spots & railways inside",
        activeSummary: "Lasso Area: {spots} spots · {lines} lines · {stns} stations",
        redraw: "Redraw",
        clear: "✕ Clear",
        drawerKicker: "CUSTOM LASSO REGION",
        drawerTitle: "Drawn Area Selection",
        drawerSub: "{spots} spots · {lines} rail lines · {stns} stations inside",
        focusBtn: "Focus Area",
        batchAllBtn: "📁 Batch Add All to Group",
        tabSpots: "📍 Spots ({n})",
        tabLines: "🚅 Rail ({n})",
        tabStations: "🚉 Stations ({n})",
        emptySpots: "No attractions found inside the drawn area",
        emptyLines: "No operating railways pass through the drawn area",
        emptyStations: "No railway stations inside the drawn area",
      },
      rail: {
        loading: "Loading all 607 operating railways & 9,048 stations across Japan…",
        searchPlaceholder: "Search any operating rail line or station (e.g. Tokaido Shinkansen, Yamanote, Shinjuku)...",
        noResults: "No rail lines or stations found for \"{query}\"",
        groupLines: "Operating Rail Lines",
        groupStations: "Stations",
        filterAll: "All Rail",
        filterShinkansen: "Shinkansen",
        filterJr: "JR Lines",
        filterSubway: "Subway",
        filterPrivate: "Private",
        filterThird: "3rd-Sector",
        filterTram: "Tram / Mono / Cable",
        catShinkansen: "Shinkansen",
        catJr: "JR Conventional",
        catSubway: "Subway / Municipal",
        catPrivate: "Private Railway",
        catThird: "Third-Sector Rail",
        catTram: "Tram / Monorail / Cable",
        rc11: "JR Rail",
        rc12: "Conventional Rail",
        rc13: "Funicular / Cable Car",
        rc14: "Suspended Monorail",
        rc15: "Straddle Monorail",
        rc16: "AGT / New Transit",
        rc17: "Trolleybus",
        rc21: "Streetcar / Tram",
        rc22: "Suspended Monorail",
        rc23: "Straddle Monorail",
        rc24: "AGT / Guideway",
        rc25: "Maglev (Linimo)",
        hintOverview: "{lines} operating rail lines & {stations} stations loaded — click any line or zoom in for stations",
        hintLine: "Selected \"{name}\" ({n} stations) — click any station for transfers & nearby spots",
        overviewKicker: "JAPAN ALL OPERATING RAILWAYS · MLIT N02",
        overviewTitle: "All Operating Railways in Japan",
        overviewSub: "{lines} operating lines · {stations} stations (Shinkansen, JR, Subway, Private, Tram, Monorail & Cable)",
        linesCount: "{n} lines",
        stationsCount: "{n} stations",
        transfersCount: "{n} lines",
        focusLine: "Fit Line",
        servicesHeading: "🚆 Operating Train Services ({n})",
        servicesPaidTag: "Ltd. Exp. Fee",
        servicesPaidLegend: "🎟️ Extra Limited Express / Reserved Seat ticket required",
        backOverview: "All Lines",
        tabStations: "Stations ({n})",
        tabNearby: "Nearby Spots ({n})",
        stationKicker: "STATION & TRANSFERS",
        stationWikiLoading: "Loading station photo & introduction…",
        stationWikiZoom: "Tap to enlarge photo",
        stationWikiReadMore: "Read on Wikipedia ↗",
        stationWikiFallbackJa: "Japanese Wikipedia",
        stationWikiNone: "No encyclopedia summary available for this station yet. Explore serving lines & nearby spots below.",
        stationOpenMaps: "Google Maps ↗",
        stationLinesHeading: "Serving Rail Lines ({n})",
        stationNearbyHeading: "Nearby Curated Spots ({n})",
        noNearbyAtts: "No curated spots directly along this line yet — switch to Regions Mode to explore freely.",
        tooltipLineSub: "{op} · {n} stations · Click to inspect",
        tooltipStationSub: "{n} operating line(s) · Click for transfers",
        tooltipSwitchToRegion: "🗾 Click to explore in Regions Mode ({n} spots)",
        multiLinesTitle: "{n} Lines Selected",
        multiLinesSub: "{stns} stations · {km} km · {atts} nearby spots",
        multiFocusLines: "Focus Selected",
        multiClearLines: "Clear Selection",
        multiSharedHubs: "🔀 Shared Interchange Stations ({n})",
        multiCtrlHint: "Hold Ctrl / Cmd + click lines to multi-select",
        openRailList: "Rail Directory",
        filterLinesPlaceholder: "Filter lines or operators in this list…",
        okinawaRailSub: "Yui Rail (Okinawa Monorail) · Click to zoom",
        routeBtn: "Route Planner",
        routeTitle: "Rail Route Planner",
        routeSubtitle: "Pick any two stations on the map or search below to find real rail lines & transfers",
        originLabel: "Origin",
        destLabel: "Destination",
        originPlaceholder: "Search origin station or click on map…",
        destPlaceholder: "Search destination station or click on map…",
        setOrigin: "Set Origin",
        setDest: "Set Destination",
        swapBtn: "Swap stations",
        clearRoute: "Clear Route",
        pickOnMapHint: "Tip: You can also click any station directly on the map",
        optFastest: "Recommended (w/ Shinkansen)",
        optNoShinkansen: "Local / Non-Shinkansen",
        summaryTransfers: "{n} transfer(s)",
        summaryDirect: "Direct",
        summaryStops: "{n} stops",
        summaryDist: "~{km} km",
        rideStops: "Ride {n} stops",
        showStops: "Show {n} intermediate stops",
        hideStops: "Hide stops",
        transferAt: "Transfer at {name}",
        walkTransfer: "Walk transfer to {name} (~{m}m)",
        noRouteFound: "No connected rail route found between \"{from}\" and \"{to}\".",
        sameStation: "Origin and destination are the same station.",
        openGoogleMaps: "Check live timetable & fare on Google Maps ↗",
        focusRoute: "Fit Route",
        pinOrigin: "A",
        pinDest: "B",
        pinTransfer: "T",
        filterRegionAll: "All Regions",
        filterTypeAll: "All Rail Types",
        filterTypeStreetcar: "Streetcar / Tram",
        filterTypeMonorail: "Monorail",
        filterTypeCable: "Cable Car / Funicular",
        filterTypeAgt: "AGT / Maglev",
        filterOpAll: "All Operators",
        toggleHasAtts: "✨ Near Spots",
        toggleInView: "🗺️ In Map View",
        resetFilters: "Reset",
        sortDefault: "Sort: Default",
        sortStnsDesc: "Stations: High → Low",
        sortStnsAsc: "Stations: Low → High",
        sortKmDesc: "Length: Long → Short",
        sortKmAsc: "Length: Short → Long",
        sortAttsDesc: "Nearby Spots: Most",
        sortNameAsc: "Name: A → Z",
        emptyFilterResult: "No operating rail lines match your current filters. Try resetting filters.",
      },
      feedback: {
        btnLabel: "Send Feedback",
        modalKicker: "USER FEEDBACK",
        modalTitle: "Share Your Feedback",
        modalSub: "Your suggestions go directly to the developer to help improve JapanMap Explorer!",
        categoryLabel: "Category",
        catSuggestion: "Feature Idea",
        catBug: "Bug Report",
        catAttraction: "Attraction Tip",
        catRailway: "Railway Data",
        catOther: "Other",
        ratingLabel: "Overall Rating",
        messageLabel: "Your Message *",
        messagePlaceholder: "Share ideas, missing spots, or any issues you encountered…",
        submitBtn: "Submit Feedback",
        submitting: "Submitting…",
        successMsg: "Thank you! Your feedback has been received.",
        errorMinLen: "Please write at least 2 characters.",
        errorGeneric: "Failed to submit: {msg}",
      },
      admin: {
        btnLabel: "Admin Dashboard",
        kicker: "ADMIN DASHBOARD",
        title: "Analytics & User Feedback",
        refresh: "Refresh",
        loading: "Loading user statistics and feedback…",
        loadError: "Load error: {msg}",
        statTodayVisitors: "Today Visitors (All)",
        statTotalVisitors: "Total Visitors (All)",
        statVisitorSub: "{v} views · {g} guests",
        statTotalUsers: "Total Users",
        statActive7d: "7-Day Active",
        statTotalFb: "Total Feedback",
        statAvgRating: "Avg Rating",
        tabFeedback: "Feedback ({n})",
        tabUsers: "Users ({n})",
        tabTraffic: "Daily Traffic ({n}d)",
        trafficEmpty: "No visitor stats yet (tracks automatically on live site; admin visits excluded).",
        trafficRowMeta: "{v} views · {g} guests · {s} signed-in",
        statusAll: "All",
        statusOpen: "Open",
        statusReviewed: "Reviewed",
        statusResolved: "Resolved",
        deleteConfirm: "Delete this feedback entry permanently?",
        emptyFeedback: "No feedback entries match this filter.",
        emptyUsers: "No registered users yet.",
        userFavs: "{n} favorites",
        userLastActive: "Last active: {time}",
        userJoined: "Joined: {time}",
        tabSubmissions: "Submissions ({n})",
        subPending: "Pending",
        subApproved: "Approved",
        subRejected: "Rejected",
        subApproveBtn: "✅ Approve",
        subRejectBtn: "⛔ Reject",
        subEmpty: "No community attraction submissions match this filter.",
        subDeleteConfirm: "Permanently delete this community submission?",
      },
      community: {
        badgeApproved: "Community",
        badgePending: "⏳ Pending Review (Only visible to you)",
        badgeRejected: "Not Approved",
        submitNotice: "Submitted attractions go through admin review before appearing publicly (up to 3 auto-compressed photos).",
        submittedAlert: "Attraction submitted for review! You can preview it on the map right away while awaiting approval.",
        authorBy: "Shared by {name}",
      },
    },

    ja: {
      app: {
        title: "日本旅図 — インタラクティブ日本観光地図",
        brandSeal: "日",
        brandTitle: "日本旅図",
        brandSubtitle: "JAPAN INTERACTIVE ATLAS",
        homeTitle: "日本全体へ戻る",
      },
      breadcrumb: {
        ariaLabel: "パンくずリスト",
        japan: "全国47都道府県",
        favorites: "お気に入りスポット",
        groups: "マイグループ",
      },
      search: {
        placeholder: "都道府県・市区町村・スポットを検索（例：京都、清水寺、富士山）...",
        clear: "検索をクリア",
        btnTitle: "スポットや都道府県を検索",
        ariaLabel: "検索",
        noResults: "「{query}」に一致する都道府県やスポットが見つかりません",
        groupPrefectures: "都道府県",
        groupMunicipalities: "市区町村",
        groupAttractions: "観光スポット",
        groupAirports: "空港",
        prefSub: "{tagline}・{n} スポット",
      },
      font: {
        switcherTitle: "UI・地図のフォントスタイルを切替",
        styleAria: "フォントスタイル",
        sizeAria: "文字サイズ",
        sizeTitle: "文字サイズを切替（小 / 中 / 大）",
        mobileBtnTitle: "言語・フォント設定",
        icon: "字",
        editorial: "旅誌明朝",
        wenkai: "文楷ゴシック",
        rounded: "丸ゴシック",
        sizeSm: "小",
        sizeMd: "中",
        sizeLg: "大",
        labelLang: "言語",
        labelSize: "文字サイズ",
        labelStyle: "フォント",
      },
      regions: {
        all: "全国",
        hokkaido: "北海道",
        tohoku: "東北",
        kanto: "関東",
        chubu: "中部",
        kinki: "近畿",
        chugoku: "中国",
        shikoku: "四国",
        kyushu: "九州・沖縄",
      },
      categories: {
        "歷史文化": "歴史・文化",
        "自然風景": "自然・絶景",
        "城市地標": "都市・ランドマーク",
        "溫泉療癒": "温泉・癒し",
        "美食街區": "グルメ・街歩き",
        "海島秘境": "離島・秘境",
        "主題樂園": "テーマパーク",
        "私房景點": "穴場スポット",
        "自訂景點": "マイスポット",
      },
      map: {
        ariaLabel: "インタラクティブ日本地図",
        loading: "日本47都道府県・1,900以上の市区町村マップを描画中…",
        loadError: "地図データの読み込みに失敗しました：{msg}",
        backJapan: "日本全体へ",
        backJapanTitle: "日本全体表示に戻る (Esc)",
        includeIslands: "離島も含める",
        mainlandOnly: "本島のみ表示",
        toggleIslandsTitle: "本島フォーカス / 離島含む全景を切替",
        zoomIn: "拡大",
        zoomOut: "縮小",
        zoomReset: "表示をリセット",
        loadFailed: "地図データを読み込めませんでした。接続を確認して再度お試しください",
        hintJapan: "都道府県をクリックして市区町村を拡大表示・スクロールで拡縮、ドラッグで移動",
        hintJapanMobile: "都道府県をタップして探索・ピンチで拡縮＆ドラッグ移動",
        hintPref: "「{name}」を表示中 — 市区町村をクリックしてスポットを見る（オレンジのピンは厳選スポット）",
        hintMuni: "「{name}」を選択中 — 右側のスポットカードをクリックすると詳細と写真ギャラリーを表示します",
        okinawaInsetTitle: "沖縄県",
        okinawaInsetTitleCompact: "沖縄県",
        okinawaInsetSub: "厳選 {n} スポット・クリックで拡大",
        okinawaInsetSubCompact: "{n} 件・タップ",
        tooltipPrefBadge: "厳選 {n} スポット・クリックして探索",
        tooltipSwitchToRail: "🚅 クリックで鉄道モードへ切替",
        tooltipSwitchToRailStn: "🚉 クリックで駅情報・周辺スポットを表示",
        backToDistrict: "エリアに戻る",
        multiCtrlTip: "ヒント：Ctrl / Cmd を押しながらクリックで複数選択",
        tooltipMuniBadge: "★ {n} 件のスポット・クリックで表示",
        tooltipMuniEmpty: "クリックして探索・マイスポットを追加",
      },
      drawer: {
        defaultKicker: "エリア探索",
        defaultTitle: "都道府県を選択してください",
        closeTitle: "パネルを閉じる",
        sheetExpand: "全画面表示",
        sheetHalf: "半分に戻す",
        sheetPeek: "地図を見る",
        sheetShowList: "一覧を見る",
        prefHeader: "{region}地方・県庁所在地：{capital}",
        featuredMunis: "ピックアップ市区町村",
        viewAllPref: "県内すべて ({n})",
        allPrefCount: "県内計 {n} スポット",
        viewAllPrefDefault: "県内すべてを見る",
        prefListHeading: "✨ {name}の厳選スポット（{n}件）",
        prefListTip: "左側の地図で市区町村をクリックすると絞り込みができます。下のカードから詳細と写真をご覧いただけます。",
        muniListHeading: "📍 {name}のスポット（{n}件）",
        muniAddBtn: "＋ スポット追加",
        multiPrefsTitle: "{n} 件の都道府県を選択中",
        multiMunisTitle: "{n} 件の市区町村を選択中",
        multiFocusBtn: "選択エリアにフォーカス",
        multiClearBtn: "選択解除",
        multiSpotsHeading: "選択エリアの厳選スポット（{n}）",
        multiCtrlHint: "Ctrl / Cmd を押しながら地図またはタグをクリックで複数選択",
        muniEmptyTitle: "「{name}」にはまだ収録スポットがありません",
        muniEmptyDesc: "地図上のオレンジのピンが付いた市区町村から厳選スポットを閲覧するか、お気に入りのスポットと写真を新しく追加できます。",
        muniEmptyAddBtn: "＋ {name}にスポットを追加",
        photoCount: "📷 写真 {n} 枚",
        cardCta: "詳細と写真ギャラリーを見る",
        favAddTitle: "お気に入りに追加",
        favRemoveTitle: "お気に入りから削除",
      },
      detail: {
        back: "スポット一覧へ戻る",
        addPhoto: "＋ 写真を追加",
        favAdd: "お気に入り",
        favAdded: "お気に入り済",
        deleteCustom: "マイスポットを削除",
        deleteConfirm: "このマイスポットを削除してもよろしいですか？",
        zoomHint: "🔍 クリックして写真を拡大",
        sectionIntro: "スポット紹介",
        sectionHighlights: "見どころ",
        sectionInfo: "基本・アクセス情報",
        labelAccess: "🚃 アクセス",
        labelSeason: "🌸 ベストシーズン",
        labelHours: "🕒 営業時間",
        fallbackAccess: "現地の交通情報をご確認ください",
        fallbackSeason: "通年",
        fallbackHours: "現地案内に準ずる",
        sectionGallery: "写真ギャラリー",
        galleryEmpty: "写真はありません",
        galleryEmptyHint: "右上の「＋ 写真を追加」からご自身の写真を追加できます。",
        galleryCount: "全 {total} 枚（別アングル {other} 枚・クリックで拡大）",
        coverLabel: "メイン写真",
        photoLabel: "写真 {n}",
        lbClose: "閉じる (Esc)",
        lbPrev: "前へ (←)",
        lbNext: "次へ (→)",
      },
      favorites: {
        btnLabel: "お気に入り",
        btnTitle: "お気に入りスポットを見る",
        kicker: "MY TRAVEL WISHLIST",
        title: "お気に入りスポット",
        subtitle: "{n} 件のスポットを保存中",
        emptyTitle: "お気に入りスポットはまだありません",
        emptyDesc: "地図から都道府県や市区町村を探索し、スポットカードのハートをクリックしてお気に入りリストを作りましょう。",
      },
      custom: {
        kicker: "スポット追加",
        title: "マイスポットを追加",
        nameLabel: "スポット名 *",
        namePlaceholder: "例：浅草文化観光センター",
        nameJaLabel: "日本語名（任意）",
        nameJaPlaceholder: "例：浅草文化観光センター",
        categoryLabel: "カテゴリー",
        taglineLabel: "ひとこと紹介",
        taglinePlaceholder: "このスポットの魅力をひとことで",
        descLabel: "詳細紹介",
        descPlaceholder: "見どころや旅のメモ・感想などを入力...",
        accessLabel: "アクセス",
        accessPlaceholder: "例：地下鉄駅から徒歩5分",
        hoursLabel: "ベストシーズン / 営業時間",
        hoursPlaceholder: "例：09:00–17:00",
        photosLabel: "写真（複数選択可）",
        pickPhotosBtn: "📁 写真を選択",
        noPhotosHint: "まだ写真が選択されていません（任意・後から追加可）",
        cancel: "キャンセル",
        save: "スポットを保存",
        desktopOnlyAlert: "ローカル画像選択はデスクトップ版アプリでご利用いただけます。",
        storageFullAlert: "ブラウザの保存容量がいっぱいです。写真の枚数を減らしてください。",
      },
      auth: {
        signInGoogle: "Google でログイン",
        signInShort: "ログイン",
        signOut: "ログアウト",
        signingIn: "ログイン中…",
        modalTitle: "Google アカウントでログイン",
        modalDesc: "ログインすると、オリジナルのスポットグループを作成し、行きたい場所を分類・保存して全デバイスに自動クラウド同期できます。",
        continueGoogle: "Google アカウントで続行",
        onlyGoogleNote: "Google アカウントのみで簡単にログインできます。パスワードの新規設定は不要です。",
        webviewWarning: "Threads・LINE などのアプリ内ブラウザを検出しました。Google のセキュリティポリシーによりアプリ内ブラウザではログインできません。右上または右下のメニューから「デフォルトブラウザ（Chrome / Safari）で開く」を選択して再度お試しください。",
        popupBlocked: "ログインウィンドウがブラウザにブロックされました。ポップアップを許可するか、標準ブラウザで開いて再度お試しください。",
        unauthorizedDomain: "ドメイン「{host}」が Firebase の承認済みドメインに登録されていません。Firebase Console → Authentication → Settings → 承認済みドメイン に追加してください（即時反映されます）。",
        errorGeneric: "ログインに失敗しました：{msg}",
        signedInAs: "ログイン中",
        syncing: "同期中…",
        synced: "クラウド同期済み",
      },
      groups: {
        btnLabel: "グループ",
        drawerTitle: "マイグループ",
        drawerSubtitle: "オリジナルの旅リストを作って、行きたい日本のスポットを整理",
        createBtn: "＋ 新規グループ",
        createTitle: "新しいグループを作成",
        editTitle: "グループを編集",
        nameLabel: "グループ名",
        namePlaceholder: "例：2026 関西お花見、東京グルメ巡り",
        noteLabel: "メモ（任意）",
        notePlaceholder: "日程や季節、同行者へのメモなどを入力…",
        colorLabel: "カラー",
        save: "保存",
        cancel: "キャンセル",
        delete: "グループを削除",
        deleteConfirm: "グループ「{name}」を削除してもよろしいですか？この操作は取り消せません。",
        rename: "編集",
        countSpots: "{n} スポット",
        emptyGroups: "まだグループがありません",
        emptyGroupsSub: "上の「＋ 新規グループ」から、行きたいスポットを分類・整理してみましょう。",
        emptySpots: "このグループにはまだスポットがありません",
        emptySpotsSub: "地図でスポットを探索している際に「グループに追加」を押すとここに保存されます。",
        addToGroup: "グループに追加",
        inGroupsCount: "{n} グループに追加済",
        pickerTitle: "グループを選択",
        quickCreatePlaceholder: "新しいグループ名を入力してすぐ作成…",
        quickCreateBtn: "作成して追加",
        removeFromGroup: "削除",
        backToList: "グループ一覧へ",
        showOnMap: "地図で見る",
        clearMapFilter: "グループ絞り込みを解除",
        mapFilterBanner: "地図にグループを表示中：{name}（{n} スポット）",
        loginRequiredTitle: "ログインしてグループ機能を使う",
        loginRequiredSub: "Google アカウントでログインすると、オリジナルのグループを作成して行きたいスポットや駅を自由に分類・保存できます。",
        countStations: "{n} 駅",
        countMixed: "{a} スポット · {s} 駅",
        sectionSpots: "📍 保存したスポット（{n}）",
        sectionStations: "🚉 保存した駅（{n}）",
        pickerStationTitle: "駅をグループに追加",
        jumpToRailMap: "鉄道路線図で見る",
        emptyItems: "このグループにはまだスポットや駅がありません",
        emptyItemsSub: "地図でスポットや駅を探索している際に「グループに追加」を押すとここに保存されます。",
        allGroupsChip: "すべて",
        openListBtn: "グループ一覧",
        newGroupShort: "＋ 新規",
        modeHint: "グループ専用マップ — 上のグループを選ぶと保存したスポット・駅・周辺路線をすっきり表示",
        modeHintSignIn: "Google でログインすると専用マップでマイグループを確認できます",
        batchAddBtn: "📁 まとめてグループへ",
        batchSelected: "選択中：{summary}",
        batchPickerTitle: "まとめてグループに追加",
        batchSelectCard: "選択",
        batchSelectedCard: "✓ 選択済",
      },
      settings: {
        btnTitle: "言語・表示設定",
      },
      modes: {
        attractions: "エリアモード",
        attractionsShort: "エリア",
        railway: "鉄道モード",
        railwayShort: "鉄道",
        groups: "グループモード",
        groupsShort: "グループ",
      },
      layers: {
        spots: "スポット",
        rails: "鉄道",
        airports: "空港",
        toggleSpotsTitle: "地図上のスポット表示を切替",
        toggleRailsTitle: "地図上の鉄道路線表示を切替",
        toggleAirportsTitle: "地図上の空港表示を切替",
      },
      airport: {
        kicker: "JAPAN AIRPORT",
        tierHub: "主要国際ハブ空港",
        tierIntl: "国際・主要空港",
        tierDom: "国内・離島空港",
        tooltipCta: "クリックして空港案内・アクセス鉄道・周辺スポットを表示",
        focusBtn: "空港へズーム",
        explorePrefBtn: "都道府県を探索",
        backBtn: "閉じる",
        accessHeading: "アクセス鉄道・最寄り駅（{n}）",
        accessLoading: "鉄道アクセス情報を読み込み中…",
        accessEmpty: "周辺 8 km 以内に鉄道駅がありません（空港バス・レンタカーをご利用ください）",
        nearbyHeading: "周辺のおすすめスポット（{n}）",
        wikiLoading: "空港の写真と概要を読み込み中…",
        wikiNone: "Wikipedia の概要が見つかりませんでした",
      },
      share: {
        copyLinkBtn: "🔗 共有リンクをコピー",
        exportJsonBtn: "📥 JSON出力",
        exportKmlBtn: "🗺️ KML出力",
        importJsonBtn: "📤 旅程・スポット読込",
        exportAllBtn: "📥 全バックアップ出力 (.json)",
        linkCopied: "✓ 共有リンクをコピーしました！友達はログイン不要で地図を確認できます。",
        linkCopyPrompt: "以下の共有リンクをコピーして友達に送ってください：",
        emptyToShare: "共有できるスポットや駅がまだありません。",
        exportedJson: "✓ JSONファイルを出力しました（{spots} スポット・{stns} 駅）",
        exportedKml: "✓ Google マップ用 KML ファイルを出力しました",
        sharedKicker: "SHARED TRIP · 共有された旅程",
        sharedBy: "{author} さんの共有",
        sharedDefaultTitle: "共有された日本旅行プラン",
        sharedDefaultAuthor: "友達",
        myFavsTitle: "お気に入り日本スポット",
        saveToGroupBtn: "📁 マイグループに保存",
        saveToFavsBtn: "❤️ すべてお気に入り追加",
        exitSharedBtn: "✕ プレビュー終了",
        savedToGroupToast: "✓「{name}」をマイグループに保存しました！",
        savedToFavsToast: "✓ {n} 件のスポットをお気に入りに追加しました！",
        importedPreviewToast: "✓「{name}」（{spots} スポット・{stns} 駅）を地図に表示しました",
        importedBackupToast: "✓ お気に入り {favs} 件・個人スポット {cust} 件を読み込みました",
        importInvalid: "ファイル形式が無効です。日本旅図で出力した .json ファイルを選択してください。",
        sharedLinkInvalid: "共有リンクのデータが無効または破損しています。",
        sharedModeBarTag: "🎁 共有：{name}",
        customSpotCount: "オリジナルスポット {n} 件を含む",
      },
      gps: {
        sectionTitle: "📍 正確な GPS 座標（地図にピンを正確に配置）",
        pickOnMap: "📍 地図で指定",
        searchByName: "🔍 名称から検索",
        searching: "検索中…",
        pastePlaceholder: "Google マップ URL または座標（例：35.0116, 135.7681）を貼り付け",
        latLabel: "緯度 Lat",
        lonLabel: "経度 Lon",
        statusEmpty: "未入力の場合は市区町村の中心に配置されます",
        statusSet: "✓ 正確な GPS 座標を設定：{lat}, {lon}",
        statusParsed: "✓ 座標を自動取得しました：{lat}, {lon}",
        statusNotFound: "「{q}」の座標が見つかりません。「📍 地図で指定」や Google マップ URL をお試しください",
        statusOutOfJapan: "日本の範囲外です（緯度 20〜46、経度 122〜154）",
        pickBanner: "地図上の正確な位置をクリックしてください（拡大・移動も可能です）",
        cancel: "キャンセル",
      },
      lasso: {
        btnLabel: "範囲囲み",
        btnTitle: "地図上をペンで囲んで範囲内のスポット・駅・鉄道路線を表示",
        drawPrompt: "地図上でドラッグして囲むと、範囲内のスポット・駅・鉄道を表示します",
        activeSummary: "囲み範囲：{spots} スポット · {lines} 路線 · {stns} 駅",
        redraw: "描き直す",
        clear: "✕ 解除",
        drawerKicker: "CUSTOM LASSO REGION",
        drawerTitle: "囲み選択エリア",
        drawerSub: "範囲内：{spots} スポット · {lines} 路線 · {stns} 駅",
        focusBtn: "範囲にフォーカス",
        batchAllBtn: "📁 すべてグループへ追加",
        tabSpots: "📍 スポット（{n}）",
        tabLines: "🚅 鉄道（{n}）",
        tabStations: "🚉 駅（{n}）",
        emptySpots: "囲んだ範囲内にスポットはありません",
        emptyLines: "囲んだ範囲内に運行鉄道路線はありません",
        emptyStations: "囲んだ範囲内に駅はありません",
      },
      rail: {
        loading: "全国 607 路線・9,048 駅の運行鉄道データを読み込み中…",
        searchPlaceholder: "全国の鉄道路線・駅名を検索（例：東海道新幹線、山手線、ゆいレール、新宿）...",
        noResults: "「{query}」に一致する路線または駅が見つかりません",
        groupLines: "鉄道路線",
        groupStations: "駅",
        filterAll: "全路線",
        filterShinkansen: "新幹線",
        filterJr: "JR 在来線",
        filterSubway: "地下鉄",
        filterPrivate: "私鉄",
        filterThird: "第三セクター",
        filterTram: "路面・モノレール・ケーブル",
        catShinkansen: "新幹線",
        catJr: "JR 在来線",
        catSubway: "地下鉄・公営",
        catPrivate: "民営鉄道（私鉄）",
        catThird: "第三セクター鉄道",
        catTram: "路面・モノレール・索道",
        rc11: "JR 普通鉄道",
        rc12: "普通鉄道",
        rc13: "鋼索鉄道（ケーブルカー）",
        rc14: "懸垂式モノレール",
        rc15: "跨座式モノレール",
        rc16: "案内軌条式（AGT）",
        rc17: "無軌条電車",
        rc21: "軌道（路面電車）",
        rc22: "懸垂式モノレール",
        rc23: "跨座式モノレール",
        rc24: "新交通システム",
        rc25: "磁気浮上式（リニモ）",
        hintOverview: "全国 {lines} 路線・{stations} 駅を表示中 — 路線をクリックまたは拡大して駅を確認できます",
        hintLine: "「{name}」（全 {n} 駅）を選択中 — 駅をクリックすると乗換路線と周辺スポットを表示します",
        overviewKicker: "JAPAN ALL OPERATING RAILWAYS · 国土数値情報 N02",
        overviewTitle: "日本全国 営業鉄道路線図",
        overviewSub: "全 {lines} 路線・{stations} 駅（新幹線・JR・地下鉄・私鉄・路面電車・モノレール・ケーブルカー網羅）",
        linesCount: "{n} 路線",
        stationsCount: "{n} 駅",
        transfersCount: "{n} 路線乗換",
        focusLine: "全線を表示",
        servicesHeading: "🚆 運行種別・列車（{n} 種）",
        servicesPaidTag: "有料",
        servicesPaidLegend: "🎟️ 特急券・指定席券などの追加料金が必要な列車",
        backOverview: "全路線一覧へ",
        tabStations: "停車駅（{n}）",
        tabNearby: "沿線スポット（{n}）",
        stationKicker: "駅・乗換案内",
        stationWikiLoading: "駅の写真と紹介を読み込み中…",
        stationWikiZoom: "クリックで拡大表示",
        stationWikiReadMore: "Wikipedia で詳しく見る ↗",
        stationWikiFallbackJa: "日本語 Wikipedia",
        stationWikiNone: "この駅の百科事典紹介はまだありません。下の乗り入れ路線や周辺スポットをご覧ください。",
        stationOpenMaps: "Google マップ ↗",
        stationLinesHeading: "乗り入れ路線（{n}）",
        stationNearbyHeading: "駅周辺のおすすめスポット（{n}）",
        noNearbyAtts: "この沿線に登録済みスポットはありません。「エリアモード」で自由に探索できます。",
        tooltipLineSub: "{op} · 全 {n} 駅 · クリックして詳細",
        tooltipStationSub: "{n} 路線乗り入れ · クリックして乗換を確認",
        tooltipSwitchToRegion: "🗾 クリックでエリアモードへ切替（{n} スポット）",
        multiLinesTitle: "{n} 路線を選択中",
        multiLinesSub: "計 {stns} 駅 · {km} km · 周辺スポット {atts} 件",
        multiFocusLines: "選択路線にフォーカス",
        multiClearLines: "選択解除",
        multiSharedHubs: "🔀 選択路線の乗換接続駅（{n}）",
        multiCtrlHint: "Ctrl / Cmd を押しながら路線クリックで複数選択",
        openRailList: "路線一覧",
        filterLinesPlaceholder: "路線名や鉄道会社名で絞り込み…",
        okinawaRailSub: "ゆいレール（沖縄都市モノレール）· クリックで拡大",
        routeBtn: "経路検索",
        routeTitle: "鉄道ルート検索",
        routeSubtitle: "地図上の任意の2駅または駅名検索から実際の利用路線・乗換駅を案内（時刻・運賃は除く）",
        originLabel: "出発駅",
        destLabel: "到着駅",
        originPlaceholder: "出発駅を入力、または地図上の駅をクリック…",
        destPlaceholder: "到着駅を入力、または地図上の駅をクリック…",
        setOrigin: "出発に設定",
        setDest: "到着に設定",
        swapBtn: "出発・到着を入れ替え",
        clearRoute: "クリア",
        pickOnMapHint: "ヒント：地図上の駅を直接クリックしても指定できます",
        optFastest: "おすすめ（新幹線あり）",
        optNoShinkansen: "在来線・私鉄（新幹線なし）",
        summaryTransfers: "乗換 {n} 回",
        summaryDirect: "乗換なし",
        summaryStops: "全 {n} 駅",
        summaryDist: "約 {km} km",
        rideStops: "{n} 駅乗車",
        showStops: "途中 {n} 駅を表示",
        hideStops: "途中駅を隠す",
        transferAt: "「{name}」で乗換",
        walkTransfer: "「{name}」へ徒歩乗換（約 {m}m）",
        noRouteFound: "「{from}」から「{to}」まで鉄道路線がつながっていません。",
        sameStation: "出発駅と到着駅が同じです。別の駅を選択してください。",
        openGoogleMaps: "Google マップでリアルタイム時刻表・運賃を見る ↗",
        focusRoute: "全ルートを表示",
        pinOrigin: "発",
        pinDest: "着",
        pinTransfer: "換",
        filterRegionAll: "全エリア",
        filterTypeAll: "全種別",
        filterTypeStreetcar: "路面電車",
        filterTypeMonorail: "モノレール",
        filterTypeCable: "ケーブルカー",
        filterTypeAgt: "新交通・リニモ",
        filterOpAll: "全鉄道会社",
        toggleHasAtts: "✨ 沿線スポットあり",
        toggleInView: "🗺️ 地図表示範囲内",
        resetFilters: "リセット",
        sortDefault: "標準（種別順）",
        sortStnsDesc: "駅数：多い順",
        sortStnsAsc: "駅数：少ない順",
        sortKmDesc: "路線距離：長い順",
        sortKmAsc: "路線距離：短い順",
        sortAttsDesc: "沿線スポット：多い順",
        sortNameAsc: "路線名順",
        emptyFilterResult: "条件に一致する鉄道路線がありません。絞り込みを解除してお試しください。",
      },
      feedback: {
        btnLabel: "ご意見・ご要望",
        modalKicker: "USER FEEDBACK",
        modalTitle: "フィードバックを送る",
        modalSub: "いただいたご意見は開発者に直接届き、今後の機能改善に役立てられます。",
        categoryLabel: "カテゴリ",
        catSuggestion: "機能リクエスト",
        catBug: "不具合報告",
        catAttraction: "スポット追加",
        catRailway: "鉄道データ",
        catOther: "その他",
        ratingLabel: "満足度",
        messageLabel: "ご意見・詳細 *",
        messagePlaceholder: "ご感想や欲しい機能、不具合の詳細などを自由にお書きください…",
        submitBtn: "送信する",
        submitting: "送信中…",
        successMsg: "貴重なご意見をありがとうございます！正常に送信されました。",
        errorMinLen: "2文字以上入力してください。",
        errorGeneric: "送信に失敗しました：{msg}",
      },
      admin: {
        btnLabel: "管理ダッシュボード",
        kicker: "ADMIN DASHBOARD",
        title: "ユーザー統計・フィードバック管理",
        refresh: "更新",
        loading: "統計データとフィードバックを読み込み中…",
        loadError: "読み込み失敗：{msg}",
        statTodayVisitors: "本日の訪問者（未ログイン含む）",
        statTotalVisitors: "累計訪問者（未ログイン含む）",
        statVisitorSub: "閲覧 {v} 回 · ゲスト {g}",
        statTotalUsers: "総ログインユーザー",
        statActive7d: "直近7日アクティブ",
        statTotalFb: "フィードバック数",
        statAvgRating: "平均評価",
        tabFeedback: "フィードバック（{n}）",
        tabUsers: "ユーザー一覧（{n}）",
        tabTraffic: "日別アクセス（{n}日）",
        trafficEmpty: "まだアクセス記録がありません（公開サイトで自動計測・管理者は除外）。",
        trafficRowMeta: "閲覧 {v} · ゲスト {g} · ログイン {s}",
        statusAll: "すべて",
        statusOpen: "未対応",
        statusReviewed: "確認済",
        statusResolved: "対応完了",
        deleteConfirm: "このフィードバックを削除してもよろしいですか？",
        emptyFeedback: "該当するフィードバックはありません。",
        emptyUsers: "ユーザーデータがありません。",
        userFavs: "お気に入り {n} 件",
        userLastActive: "最終利用：{time}",
        userJoined: "初回登録：{time}",
        tabSubmissions: "スポット審査（{n}）",
        subPending: "審査待ち",
        subApproved: "公開済",
        subRejected: "却下",
        subApproveBtn: "✅ 承認して公開",
        subRejectBtn: "⛔ 却下",
        subEmpty: "該当するユーザー投稿スポットはありません。",
        subDeleteConfirm: "この投稿スポットを完全に削除しますか？",
      },
      community: {
        badgeApproved: "コミュニティ投稿",
        badgePending: "⏳ 審査待ち（自分のみ表示）",
        badgeRejected: "非承認",
        submitNotice: "投稿されたスポットは管理者の承認後に全ユーザーへ公開されます（写真は最大3枚・自動圧縮）。",
        submittedAlert: "スポットを投稿しました！承認されると全員に公開されます（審査中もご自身の画面では確認できます）。",
        authorBy: "{name} さんによる投稿",
      },
    },
  };

  /* -------------------- Internal State -------------------- */
  function detectDefaultDataBase() {
    try {
      const path = (window.location && window.location.pathname) || "";
      if (path.includes("/web/")) return "/data";
      if (typeof document !== "undefined" && document.querySelector) {
        if (document.querySelector('link[href^="/web/"], script[src^="/web/"]')) {
          return "/data";
        }
      }
      if (typeof window !== "undefined" && window.pywebview) {
        return "/data";
      }
    } catch (_) {}
    return "./data";
  }

  let dataBaseUrl = detectDefaultDataBase();
  let currentLang = "zh-TW";
  const packs = {}; // { en: { prefectures, attractions }, ja: { prefectures, attractions } }
  const inflightLoads = {}; // { en: Promise, ja: Promise }
  const listeners = new Set();

  function readSavedLang() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && VALID_CODES.has(saved)) return saved;
    } catch (_) {}
    return "zh-TW";
  }

  function normalizeLang(lang) {
    if (VALID_CODES.has(lang)) return lang;
    if (typeof lang === "string") {
      const lower = lang.toLowerCase();
      if (lower.startsWith("en")) return "en";
      if (lower.startsWith("ja") || lower.startsWith("jp")) return "ja";
      if (lower.startsWith("zh")) return "zh-TW";
    }
    return "zh-TW";
  }

  function getLangMeta(lang = currentLang) {
    const code = normalizeLang(lang);
    return LANGS.find((l) => l.code === code) || LANGS[0];
  }

  function setDataBase(baseUrl) {
    if (typeof baseUrl === "string" && baseUrl.trim()) {
      dataBaseUrl = baseUrl.trim().replace(/\/+$/, "");
    }
  }

  function getDataBase() {
    return dataBaseUrl;
  }

  async function loadPack(lang) {
    const code = normalizeLang(lang);
    if (code === "zh-TW") return null;
    if (packs[code]) return packs[code];
    if (inflightLoads[code]) return inflightLoads[code];

    const url = `${dataBaseUrl.replace(/\/+$/, "")}/i18n_${code}.json?v=1798477513`;
    inflightLoads[code] = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status} loading ${url}`);
        return res.json();
      })
      .then((json) => {
        packs[code] = json || { prefectures: {}, attractions: {} };
        delete inflightLoads[code];
        return packs[code];
      })
      .catch((err) => {
        delete inflightLoads[code];
        console.warn(`[I18N] Failed to load language pack "${code}" from ${url}:`, err);
        return null;
      });

    return inflightLoads[code];
  }

  function hasPack(lang = currentLang) {
    const code = normalizeLang(lang);
    return code === "zh-TW" || Boolean(packs[code]);
  }

  function getPack(lang = currentLang) {
    const code = normalizeLang(lang);
    return packs[code] || null;
  }

  function lookupKey(dict, key) {
    if (!dict || !key) return undefined;
    const parts = String(key).split(".");
    let cur = dict;
    for (let i = 0; i < parts.length; i++) {
      if (cur == null || typeof cur !== "object") return undefined;
      cur = cur[parts[i]];
    }
    return typeof cur === "string" ? cur : undefined;
  }

  function t(key, params) {
    let str = lookupKey(UI[currentLang], key);
    if (str === undefined) str = lookupKey(UI["zh-TW"], key);
    if (str === undefined) return String(key);
    if (params && typeof params === "object") {
      str = str.replace(/\{([a-zA-Z0-9_]+)\}/g, (m, k) =>
        Object.prototype.hasOwnProperty.call(params, k) && params[k] != null
          ? String(params[k])
          : m
      );
    }
    return str;
  }

  /* -------------------- Prefecture Helpers -------------------- */
  function getPrefPackEntry(p) {
    if (!p || currentLang === "zh-TW") return null;
    const code = typeof p === "string" ? p : p.code;
    const pack = packs[currentLang];
    return (pack && pack.prefectures && code && pack.prefectures[code]) || null;
  }

  function prefName(p) {
    if (!p) return "";
    const entry = getPrefPackEntry(p);
    if (entry && entry.name) return entry.name;
    if (typeof p === "string") return p;
    if (currentLang === "en") return p.romaji || p.nameZh || "";
    if (currentLang === "ja") return p.nameJa || p.nameZh || "";
    return p.nameZh || "";
  }

  function prefShortName(p) {
    if (!p) return "";
    const full = prefName(p);
    if (currentLang === "en") return full;
    if (currentLang === "ja") return full.replace(/[県府都]$/, "");
    return full.replace(/[県縣府都]$/, "");
  }

  function prefRegion(p) {
    if (!p) return "";
    const entry = getPrefPackEntry(p);
    if (entry && entry.region) return entry.region;
    if (typeof p === "object" && p.regionKey) {
      return regionLabel(p.regionKey);
    }
    return (typeof p === "object" && p.region) || "";
  }

  function prefCapital(p) {
    if (!p) return "";
    const entry = getPrefPackEntry(p);
    if (entry && entry.capital) return entry.capital;
    return (typeof p === "object" && p.capital) || "";
  }

  function prefTagline(p) {
    if (!p) return "";
    const entry = getPrefPackEntry(p);
    if (entry && entry.tagline) return entry.tagline;
    return (typeof p === "object" && p.tagline) || "";
  }

  /* -------------------- Attraction Helpers -------------------- */
  function getAttrPackEntry(a) {
    if (!a || currentLang === "zh-TW") return null;
    const id = typeof a === "string" ? a : a.id;
    const pack = packs[currentLang];
    return (pack && pack.attractions && id && pack.attractions[id]) || null;
  }

  function attrName(a) {
    if (!a) return "";
    const entry = getAttrPackEntry(a);
    if (entry && entry.name) return entry.name;
    if (typeof a === "string") return a;
    if (currentLang === "ja" && a.nameJa) return a.nameJa;
    return a.name || "";
  }

  function attrSubName(a) {
    if (!a || typeof a !== "object") return "";
    if (currentLang === "zh-TW") return a.nameJa || "";
    if (currentLang === "en") return a.nameJa || "";
    // In Japanese, avoid duplicating the exact same Japanese title
    const primary = attrName(a);
    if (a.nameJa && a.nameJa !== primary) return a.nameJa;
    return "";
  }

  function attrMuni(a) {
    if (!a) return "";
    const entry = getAttrPackEntry(a);
    if (entry && entry.municipalityName) return entry.municipalityName;
    return (typeof a === "object" && a.municipalityName) || "";
  }

  function attrCategory(cat) {
    if (!cat) return "";
    const dict = UI[currentLang] && UI[currentLang].categories;
    if (dict && Object.prototype.hasOwnProperty.call(dict, cat)) {
      return dict[cat];
    }
    const fallback = UI["zh-TW"].categories;
    if (fallback && Object.prototype.hasOwnProperty.call(fallback, cat)) {
      return fallback[cat];
    }
    return String(cat);
  }

  function attrTagline(a) {
    if (!a) return "";
    const entry = getAttrPackEntry(a);
    if (entry && entry.tagline) return entry.tagline;
    return (typeof a === "object" && a.tagline) || "";
  }

  function attrDesc(a) {
    if (!a) return "";
    const entry = getAttrPackEntry(a);
    if (entry && entry.description) return entry.description;
    return (typeof a === "object" && a.description) || "";
  }

  function attrHighlights(a) {
    if (!a) return [];
    const entry = getAttrPackEntry(a);
    if (entry && Array.isArray(entry.highlights) && entry.highlights.length) {
      return entry.highlights;
    }
    return (typeof a === "object" && Array.isArray(a.highlights)) ? a.highlights : [];
  }

  function attrAccess(a) {
    if (!a) return "";
    const entry = getAttrPackEntry(a);
    if (entry && entry.access) return entry.access;
    return (typeof a === "object" && a.access) || "";
  }

  function attrBestSeason(a) {
    if (!a) return "";
    const entry = getAttrPackEntry(a);
    if (entry && entry.bestSeason) return entry.bestSeason;
    return (typeof a === "object" && a.bestSeason) || "";
  }

  function attrHours(a) {
    if (!a) return "";
    const entry = getAttrPackEntry(a);
    if (entry && entry.hours) return entry.hours;
    return (typeof a === "object" && a.hours) || "";
  }

  function regionLabel(regionKey) {
    if (!regionKey) return "";
    return t(`regions.${regionKey}`);
  }

  /* -------------------- DOM & Lifecycle -------------------- */
  function syncDocumentLang() {
    if (typeof document === "undefined" || !document.documentElement) return;
    const meta = getLangMeta(currentLang);
    document.documentElement.lang = meta.htmlLang;
    document.documentElement.dataset.lang = currentLang;
  }

  function applyDOM(root) {
    const scope = root || (typeof document !== "undefined" ? document : null);
    if (!scope || !scope.querySelectorAll) return;

    scope.querySelectorAll("[data-i18n]").forEach((node) => {
      const key = node.getAttribute("data-i18n");
      if (key) node.textContent = t(key);
    });
    scope.querySelectorAll("[data-i18n-html]").forEach((node) => {
      const key = node.getAttribute("data-i18n-html");
      if (key) node.innerHTML = t(key);
    });
    scope.querySelectorAll("[data-i18n-placeholder]").forEach((node) => {
      const key = node.getAttribute("data-i18n-placeholder");
      if (key) node.setAttribute("placeholder", t(key));
    });
    scope.querySelectorAll("[data-i18n-title]").forEach((node) => {
      const key = node.getAttribute("data-i18n-title");
      if (key) node.setAttribute("title", t(key));
    });
    scope.querySelectorAll("[data-i18n-aria]").forEach((node) => {
      const key = node.getAttribute("data-i18n-aria");
      if (key) node.setAttribute("aria-label", t(key));
    });

    if (scope === document) {
      document.title = t("app.title");
    }
  }

  function getLang() {
    return currentLang;
  }

  async function setLang(lang) {
    const next = normalizeLang(lang);
    const prev = currentLang;
    if (next !== "zh-TW") {
      await loadPack(next);
    }
    currentLang = next;
    syncDocumentLang();
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch (_) {}
    applyDOM();
    listeners.forEach((fn) => {
      try {
        fn(next, prev);
      } catch (err) {
        console.error("[I18N] Listener error:", err);
      }
    });
    return next;
  }

  function onChange(fn) {
    if (typeof fn !== "function") return () => {};
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  async function init(options = {}) {
    if (options && options.dataBaseUrl) {
      setDataBase(options.dataBaseUrl);
    }
    const initial = options && options.lang
      ? normalizeLang(options.lang)
      : readSavedLang();
    return setLang(initial);
  }

  // Initialize synchronously from saved preference so getLang() is immediately accurate
  currentLang = readSavedLang();
  syncDocumentLang();

  window.I18N = {
    LANGS,
    UI,
    getLang,
    getLangMeta,
    setLang,
    init,
    loadPack,
    hasPack,
    getPack,
    onChange,
    t,
    prefName,
    prefShortName,
    prefRegion,
    prefCapital,
    prefTagline,
    attrName,
    attrSubName,
    attrMuni,
    attrCategory,
    attrTagline,
    attrDesc,
    attrHighlights,
    attrAccess,
    attrBestSeason,
    attrHours,
    regionLabel,
    applyDOM,
    setDataBase,
    getDataBase,
  };
})();
