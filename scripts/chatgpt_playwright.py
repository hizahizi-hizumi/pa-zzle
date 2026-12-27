from __future__ import annotations

import json
from urllib.parse import urlsplit

from playwright.sync_api import (
    APIRequestContext,
    Browser,
    Error as PlaywrightError,
    Page,
    Playwright,
    Route,
    sync_playwright,
)

# API は localhost で開いた画面からの送信だけを受け付ける。
DEFAULT_TARGET = "http://localhost:3000"
ROUTER_MODULE_PATH = "/src/app/navigation/app-router.ts"
SCREEN_TRANSITIONS_MODULE_PATH = "/src/app/shell/screen-transitions.ts"
DEFAULT_VIEWPORT = {"width": 1280, "height": 800}
HTTP_TIMEOUT_MS = 10_000
HOP_BY_HOP_HEADERS = {
    "connection",
    "content-length",
    "keep-alive",
    "proxy-authenticate",
    "proxy-authorization",
    "te",
    "trailers",
    "transfer-encoding",
    "upgrade",
}
# about:blank からの要求には、route.fulfill が許可を付ける。Vite が付けた許可が残ると、付け足されずに断られる。
CORS_HEADERS = {"access-control-allow-origin"}
REQUEST_HEADERS_TO_DROP = {
    "accept-encoding",
    "connection",
    "content-length",
    "host",
    "origin",
    "referer",
}


class ChatGPTBrowser:
    """ChromiumのURL制限を迂回せず、Vite応答をPlaywright経由で描画する検証用ブラウザ。"""

    def __init__(
        self,
        *,
        path: str = "/",
        target: str = DEFAULT_TARGET,
        viewport: dict[str, int] | None = None,
    ) -> None:
        if not path.startswith("/"):
            raise ValueError(f"path must start with '/': {path}")

        self.path = path
        self.target = target.rstrip("/")
        self.viewport = dict(viewport or DEFAULT_VIEWPORT)
        self.console_errors: list[str] = []
        self.page_errors: list[str] = []
        self.failed_requests: list[str] = []
        self.page: Page
        self.browser: Browser
        self._playwright: Playwright
        self._request_context: APIRequestContext

    def __enter__(self) -> ChatGPTBrowser:
        self._playwright = sync_playwright().start()
        try:
            self._request_context = self._playwright.request.new_context()
            self.browser = self._playwright.chromium.launch(
                headless=True,
                executable_path="/usr/bin/chromium",
            )
            self.page = self.browser.new_page(viewport=self.viewport)
            self.page.on(
                "console",
                lambda message: (
                    self.console_errors.append(message.text)
                    if message.type == "error"
                    else None
                ),
            )
            self.page.on("pageerror", lambda error: self.page_errors.append(str(error)))
            self.page.on(
                "requestfailed",
                lambda request: self.failed_requests.append(
                    f"{request.url}: {request.failure}"
                ),
            )
            self.page.route(f"{self.target}/**", self._proxy)
            self.page.set_content(
                self._entry_html(),
                wait_until="domcontentloaded",
                timeout=15_000,
            )
        except BaseException:
            self._close()
            raise
        return self

    def __exit__(self, exc_type, exc_value, traceback) -> None:
        self._close()

    def _close(self) -> None:
        try:
            if hasattr(self, "browser"):
                self.browser.close()
        finally:
            try:
                if hasattr(self, "_request_context"):
                    self._request_context.dispose()
            finally:
                if hasattr(self, "_playwright"):
                    self._playwright.stop()

    def assert_no_browser_errors(self) -> None:
        errors = []
        if self.console_errors:
            errors.append(f"console.error: {self.console_errors}")
        if self.page_errors:
            errors.append(f"pageerror: {self.page_errors}")
        if self.failed_requests:
            errors.append(f"requestfailed: {self.failed_requests}")
        if errors:
            raise AssertionError("\n".join(errors))

    def _fetch(
        self,
        path: str,
        *,
        method: str = "GET",
        headers: dict[str, str] | None = None,
        data: bytes | None = None,
    ) -> tuple[int, dict[str, str], bytes]:
        request_headers = {"accept-encoding": "identity", **(headers or {})}
        response = self._request_context.fetch(
            self.target + path,
            method=method,
            headers=request_headers,
            data=data,
            timeout=HTTP_TIMEOUT_MS,
            fail_on_status_code=False,
        )
        response_headers = {
            key: value
            for key, value in response.headers.items()
            if key.lower() not in HOP_BY_HOP_HEADERS | CORS_HEADERS
        }
        return response.status, response_headers, response.body()

    def _entry_html(self) -> str:
        status, _, body = self._fetch("/")
        if status != 200:
            raise RuntimeError(f"Vite entry returned {status}")

        bootstrap = (
            f'<base href="{self.target}/">'
            f"<script>window.__PLAYWRIGHT_PATH__={json.dumps(self.path)}</script>"
        )
        return body.decode().replace("<head>", "<head>" + bootstrap, 1)

    def _proxy(self, route: Route) -> None:
        request = route.request
        url = urlsplit(request.url)
        path = url.path + (("?" + url.query) if url.query else "")
        headers = {
            key: value
            for key, value in request.headers.items()
            if key.lower() not in REQUEST_HEADERS_TO_DROP
        }
        # about:blank からの送信の Origin は null になる。画面を開いたホストからの送信として API に届ける。
        if request.method not in ("GET", "HEAD"):
            headers["origin"] = self.target
        try:
            status, response_headers, body = self._fetch(
                path,
                method=request.method,
                headers=headers,
                data=request.post_data_buffer,
            )

            if url.path == ROUTER_MODULE_PATH:
                body = self._patch_router_module(body)
            elif url.path == SCREEN_TRANSITIONS_MODULE_PATH:
                body = self._patch_screen_transitions(body)
            elif url.path.startswith("/node_modules/.vite/deps/chunk-"):
                body = self._patch_router_base(body)

            route.fulfill(status=status, headers=response_headers, body=body)
        except PlaywrightError:
            route.abort("failed")

    def _patch_router_module(self, body: bytes) -> bytes:
        text = body.decode()
        import_statement = "import { createBrowserRouter,"
        router_statement = "router = createBrowserRouter(routes);"
        if import_statement not in text or router_statement not in text:
            raise RuntimeError("App browser router was not found")
        text = text.replace(import_statement, "import { createMemoryRouter,", 1)
        text = text.replace(
            router_statement,
            'router = createMemoryRouter(routes, { initialEntries: [window.__PLAYWRIGHT_PATH__ || "/"] });',
            1,
        )
        return text.encode()

    @staticmethod
    def _patch_screen_transitions(body: bytes) -> bytes:
        # about:blank は URL を解決する基準にできないので、Vite の base URL を使う。
        destination = b"new URL(to, window.location.href)"
        if destination not in body:
            raise RuntimeError("Screen transition destination was not found")
        return body.replace(destination, b"new URL(to, document.baseURI)", 1)

    @staticmethod
    def _patch_router_base(body: bytes) -> bytes:
        # React Router uses about:blank as the URL base when location.origin is null.
        # Use the Vite base URL instead.
        return body.replace(
            b'windowImpl.location.origin : windowImpl.location.href;',
            b'windowImpl.location.origin : windowImpl.document.baseURI;',
        )
