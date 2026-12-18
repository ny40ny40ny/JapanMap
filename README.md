# 日本旅圖（Japan Interactive Atlas）

可互動式日本 47 都道府縣與 1,900+ 子行政區旅遊地圖，提供 **Windows 離線桌面版** 與 **GitHub Pages 網頁版**。

## 功能特色
- **60 FPS 硬體加速 HTML5 Canvas `Path2D` 地圖引擎**：流暢縮放、拖曳與零待機 CPU 消耗。
- **三層式探索體驗**：點選都道府縣平滑放大 → 點選真實子行政區（市區町村）顯示景點字卡 → 點選字卡進入完整景點說明頁、實用資訊與多圖燈箱相簿。
- **全 47 都道府縣收錄**：內建 228 個精選景點（每縣至少 3–13 處跨多個子行政區）與 912 張實景照片。
- **三組日系字體即時切換**：旅誌明朝（思源宋體＋霞鶩文楷）、溫潤文楷、日系圓體。
- **個人收藏與自訂景點**：支援收藏景點、為任一子行政區新增自訂景點與上傳本機相片。

## 本機開發與打包（Windows 桌面版）
```powershell
pip install -r requirements.txt
python main.py          # 直接執行桌面版
python build_exe.py     # 重新打包獨立執行檔至 dist/JapanMapExplorer/
```

## 更新 GitHub Pages 網頁版
```powershell
python scripts/build_web.py
```
執行後將 `docs/` 推送至 GitHub，並在 Repository 的 **Settings → Pages** 選擇 `main` / `/docs` 即可發布。
