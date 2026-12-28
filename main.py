"""Interactive Japan Map Windows Desktop Application (日本旅圖 Japan Explorer)."""
from __future__ import annotations

import argparse
import json
import os
import shutil
import socket
import sys
import threading
import time
import uuid
from pathlib import Path
from socketserver import ThreadingMixIn
from typing import Any
from wsgiref.simple_server import WSGIRequestHandler, WSGIServer, make_server

from bottle import Bottle, HTTPResponse, request, static_file
from PIL import Image


def get_bundle_root() -> Path:
    if getattr(sys, "frozen", False) and hasattr(sys, "_MEIPASS"):
        return Path(sys._MEIPASS)  # type: ignore[attr-defined]
    return Path(__file__).resolve().parent


def get_user_data_dir() -> Path:
    if getattr(sys, "frozen", False):
        base = Path(os.environ.get("APPDATA", Path.home())) / "JapanMapExplorer"
    else:
        base = Path(__file__).resolve().parent / "user_data"
    base.mkdir(parents=True, exist_ok=True)
    (base / "images").mkdir(parents=True, exist_ok=True)
    return base


BUNDLE_ROOT = get_bundle_root()
WEB_DIR = BUNDLE_ROOT / "web"
DATA_DIR = BUNDLE_ROOT / "data"
ASSETS_DIR = BUNDLE_ROOT / "assets"
USER_DATA_DIR = get_user_data_dir()
USER_JSON_PATH = USER_DATA_DIR / "user_store.json"
USER_IMAGES_DIR = USER_DATA_DIR / "images"

_store_lock = threading.Lock()


def load_user_store() -> dict[str, Any]:
    with _store_lock:
        if USER_JSON_PATH.exists():
            try:
                with open(USER_JSON_PATH, "r", encoding="utf-8") as f:
                    data = json.load(f)
                data.setdefault("favorites", [])
                data.setdefault("customAttractions", [])
                data.setdefault("extraPhotos", {})
                return data
            except Exception:
                pass
        return {"favorites": [], "customAttractions": [], "extraPhotos": {}}


def save_user_store(store: dict[str, Any]) -> None:
    with _store_lock:
        tmp = USER_JSON_PATH.with_suffix(".tmp")
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(store, f, ensure_ascii=False, indent=2)
        tmp.replace(USER_JSON_PATH)


def import_image_file(src_path: Path) -> str | None:
    try:
        img = Image.open(src_path)
        if img.mode != "RGB":
            img = img.convert("RGB")
        max_w = 1200
        if img.width > max_w:
            ratio = max_w / img.width
            img = img.resize((max_w, int(img.height * ratio)), Image.Resampling.LANCZOS)
        fname = f"user_{uuid.uuid4().hex[:12]}.jpg"
        dest = USER_IMAGES_DIR / fname
        img.save(dest, format="JPEG", quality=86, optimize=True)
        return f"/user-images/{fname}"
    except Exception:
        return None


def create_server() -> Bottle:
    app = Bottle()

    @app.route("/")
    def serve_index() -> Any:
        return static_file("index.html", root=str(WEB_DIR))

    @app.route("/web/<filepath:path>")
    def serve_web(filepath: str) -> Any:
        resp = static_file(filepath, root=str(WEB_DIR))
        if filepath.startswith("fonts/"):
            resp.set_header("Cache-Control", "public, max-age=86400")
        return resp

    @app.route("/data/<filepath:path>")
    def serve_data(filepath: str) -> Any:
        resp = static_file(filepath, root=str(DATA_DIR))
        resp.set_header("Cache-Control", "public, max-age=86400")
        return resp

    @app.route("/assets/<filepath:path>")
    def serve_assets(filepath: str) -> Any:
        resp = static_file(filepath, root=str(ASSETS_DIR))
        resp.set_header("Cache-Control", "public, max-age=86400")
        return resp

    @app.route("/user-images/<filepath:path>")
    def serve_user_images(filepath: str) -> Any:
        return static_file(filepath, root=str(USER_IMAGES_DIR))

    @app.get("/api/user-store")
    def api_get_user_store() -> HTTPResponse:
        return HTTPResponse(
            body=json.dumps(load_user_store(), ensure_ascii=False),
            status=200,
            headers={"Content-Type": "application/json; charset=utf-8"},
        )

    @app.post("/api/favorites")
    def api_set_favorites() -> HTTPResponse:
        payload = request.json or {}
        favs = payload.get("favorites", [])
        store = load_user_store()
        store["favorites"] = list(dict.fromkeys(str(x) for x in favs))
        save_user_store(store)
        return HTTPResponse(
            body=json.dumps({"ok": True, "favorites": store["favorites"]}, ensure_ascii=False),
            status=200,
            headers={"Content-Type": "application/json; charset=utf-8"},
        )

    @app.post("/api/custom-attractions")
    def api_add_custom_attraction() -> HTTPResponse:
        payload = request.json or {}
        name = str(payload.get("name", "")).strip()
        if not name:
            return HTTPResponse(
                body=json.dumps({"ok": False, "error": "景點名稱不能為空"}, ensure_ascii=False),
                status=400,
                headers={"Content-Type": "application/json; charset=utf-8"},
            )
        new_item = {
            "id": f"custom-{uuid.uuid4().hex[:10]}",
            "prefCode": str(payload.get("prefCode", "")),
            "municipalityCode": str(payload.get("municipalityCode", "")),
            "municipalityName": str(payload.get("municipalityName", "")),
            "name": name,
            "nameJa": str(payload.get("nameJa", "")).strip() or name,
            "category": str(payload.get("category", "自訂景點")).strip() or "自訂景點",
            "tagline": str(payload.get("tagline", "")).strip() or "使用者自訂收錄景點",
            "description": str(payload.get("description", "")).strip() or "尚未填寫詳細介紹。",
            "highlights": [h.strip() for h in payload.get("highlights", []) if str(h).strip()],
            "access": str(payload.get("access", "")).strip() or "請依當地交通資訊為主",
            "bestSeason": str(payload.get("bestSeason", "")).strip() or "四季皆宜",
            "hours": str(payload.get("hours", "")).strip() or "依現場公告",
            "images": [str(u) for u in payload.get("images", []) if str(u).strip()],
            "isCustom": True,
        }
        lat, lon = payload.get("lat"), payload.get("lon")
        if (
            isinstance(lat, (int, float)) and isinstance(lon, (int, float))
            and 20 <= lat <= 46 and 122 <= lon <= 154
        ):
            new_item["lat"], new_item["lon"] = lat, lon
        store = load_user_store()
        store["customAttractions"].append(new_item)
        save_user_store(store)
        return HTTPResponse(
            body=json.dumps({"ok": True, "attraction": new_item}, ensure_ascii=False),
            status=200,
            headers={"Content-Type": "application/json; charset=utf-8"},
        )

    @app.delete("/api/custom-attractions/<aid>")
    def api_delete_custom_attraction(aid: str) -> HTTPResponse:
        store = load_user_store()
        store["customAttractions"] = [a for a in store["customAttractions"] if a.get("id") != aid]
        store["favorites"] = [f for f in store["favorites"] if f != aid]
        save_user_store(store)
        return HTTPResponse(
            body=json.dumps({"ok": True}, ensure_ascii=False),
            status=200,
            headers={"Content-Type": "application/json; charset=utf-8"},
        )

    @app.post("/api/attractions/<aid>/photos")
    def api_add_extra_photos(aid: str) -> HTTPResponse:
        payload = request.json or {}
        urls = [str(u) for u in payload.get("images", []) if str(u).strip()]
        store = load_user_store()
        existing = store["extraPhotos"].get(aid, [])
        for u in urls:
            if u not in existing:
                existing.append(u)
        store["extraPhotos"][aid] = existing
        save_user_store(store)
        return HTTPResponse(
            body=json.dumps({"ok": True, "images": existing}, ensure_ascii=False),
            status=200,
            headers={"Content-Type": "application/json; charset=utf-8"},
        )

    return app


class DesktopBridge:
    """Exposed to JavaScript as window.pywebview.api.
    NOTE: All non-API attributes MUST start with '_' so pywebview does not
    recursively introspect WinForms/CLR window objects on the UI thread!
    """

    def __init__(self) -> None:
        self._window: Any = None

    def pick_local_images(self) -> list[str]:
        import webview  # Local import for headless mode compatibility

        if not self._window:
            return []
        file_types = ("圖片檔案 (*.jpg;*.jpeg;*.png;*.webp;*.bmp)", "所有檔案 (*.*)")
        result = self._window.create_file_dialog(
            webview.OPEN_DIALOG,
            allow_multiple=True,
            file_types=file_types,
        )
        if not result:
            return []
        imported: list[str] = []
        for path_str in result:
            url = import_image_file(Path(path_str))
            if url:
                imported.append(url)
        return imported


class _ThreadingWSGIServer(ThreadingMixIn, WSGIServer):
    daemon_threads = True
    allow_reuse_address = True


class _SilentFastHandler(WSGIRequestHandler):
    def address_string(self) -> str:
        # Skip slow reverse-DNS lookup on 127.0.0.1
        return self.client_address[0]

    def log_message(self, format: str, *args: Any) -> None:
        pass


def find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def start_http_server(port: int) -> threading.Thread:
    app = create_server()
    httpd = make_server(
        "127.0.0.1",
        port,
        app,
        server_class=_ThreadingWSGIServer,
        handler_class=_SilentFastHandler,
    )
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return t


def main() -> None:
    parser = argparse.ArgumentParser(description="Japan Interactive Map Desktop App")
    parser.add_argument("--headless-port", type=int, default=0, help="Run HTTP server only on given port (for testing)")
    args = parser.parse_args()

    if args.headless_port:
        app = create_server()
        httpd = make_server(
            "127.0.0.1",
            args.headless_port,
            app,
            server_class=_ThreadingWSGIServer,
            handler_class=_SilentFastHandler,
        )
        print(f"Serving JapanMap on http://127.0.0.1:{args.headless_port}", flush=True)
        httpd.serve_forever()
        return

    import webview

    port = find_free_port()
    start_http_server(port)
    bridge = DesktopBridge()

    icon_path = ASSETS_DIR / "icon.ico"
    window = webview.create_window(
        title="日本旅圖 — 日本互動地圖桌面版",
        url=f"http://localhost:{port}/",
        width=1380,
        height=860,
        min_size=(1024, 680),
        background_color="#dce8f0",
        js_api=bridge,
    )
    bridge._window = window

    start_kwargs: dict[str, Any] = {"gui": "edgechromium", "debug": False}
    if icon_path.exists():
        start_kwargs["icon"] = str(icon_path)

    webview.start(**start_kwargs)


if __name__ == "__main__":
    main()
