from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


server = ThreadingHTTPServer(
    ("127.0.0.1", 0), partial(Quiet, directory=str(root / "dist"))
)
Thread(target=server.serve_forever, daemon=True).start()
live = os.environ.get("CHECK_URL")
url = live or f"http://127.0.0.1:{server.server_port}/"
out = root / "browser-checks"
out.mkdir(exist_ok=True)
expect.set_options(timeout=30000)
with sync_playwright() as pw:
    b = pw.chromium.launch(
        executable_path=os.environ.get("CHROME_BIN"),
        proxy=(
            {"server": os.environ["HTTPS_PROXY"]}
            if live and os.environ.get("HTTPS_PROXY")
            else None
        ),
    )
    for width in (1200, 320, 390):
        page = b.new_page(
            viewport=dict(width=width, height=900),
            ignore_https_errors=bool(live),
            reduced_motion="reduce",
        )
        page.set_default_timeout(55000)
        page.add_init_script(
            "Object.defineProperty(navigator,'globalPrivacyControl',{get:()=>true})"
        )
        page.route(
            "**/*",
            lambda r: (
                r.fulfill(status=200, body="", content_type="text/javascript")
                if "/assets/tool-metrics" in r.request.url
                or (not live and "/assets/tool-" in r.request.url)
                else r.continue_()
            ),
        )
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url, timeout=90000)
        from journey import check

        check(page, out, width)
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), width
        assert not errors, errors
        print(width, "passed", flush=True)
        page.close()
    b.close()
server.shutdown()
