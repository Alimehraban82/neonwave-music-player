import socket
import threading
import time
import traceback
from pathlib import Path
import uvicorn
import webview

from backend.main import app


class QuietServer(uvicorn.Server):
    """Uvicorn server safe to run inside a background daemon thread."""

    def install_signal_handlers(self) -> None:
        pass


def _find_free_port(preferred: int = 8765) -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        if s.connect_ex(("127.0.0.1", preferred)) != 0:
            return preferred
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def _wait_for_server(host: str, port: int, timeout: float = 15.0) -> bool:
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            s.settimeout(0.5)
            if s.connect_ex((host, port)) == 0:
                return True
        time.sleep(0.15)
    return False


class DesktopAPI:
    def __init__(self) -> None:
        # Leading underscore prevents pywebview from serializing the Window object
        self._window = None

    def set_window(self, window) -> None:
        self._window = window

    def set_mini_mode(self, enabled: bool) -> None:
        if not self._window:
            return
        if enabled:
            self._window.resize(420, 120)
            self._window.on_top = True
        else:
            self._window.on_top = False
            self._window.resize(1320, 840)


def main() -> None:
    try:
        port = _find_free_port(8765)
        server = QuietServer(
            uvicorn.Config(app, host="127.0.0.1", port=port, log_level="warning")
        )
        thread = threading.Thread(target=server.run, daemon=True)
        thread.start()

        if not _wait_for_server("127.0.0.1", port, timeout=15.0):
            raise RuntimeError("Backend server failed to start within 15 seconds.")

        js_api = DesktopAPI()
        window = webview.create_window(
            title="NeonWave — Music Player",
            url=f"http://127.0.0.1:{port}",
            width=1320,
            height=840,
            min_size=(400, 110),
            background_color="#09090b",
            js_api=js_api,
        )
        js_api.set_window(window)
        webview.start(debug=False)
    except Exception:
        Path("neonwave_error.log").write_text(traceback.format_exc(), encoding="utf-8")
        raise


if __name__ == "__main__":
    main()
