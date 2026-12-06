import os
import sys
from pathlib import Path

APP_NAME = "NeonWave"

if getattr(sys, "frozen", False):
    BASE_DIR = Path(sys._MEIPASS)
    DATA_DIR = Path(os.environ.get("LOCALAPPDATA", Path.home())) / APP_NAME
else:
    BASE_DIR = Path(__file__).resolve().parent.parent
    DATA_DIR = BASE_DIR / "data"

DATA_DIR.mkdir(parents=True, exist_ok=True)
COVERS_DIR = DATA_DIR / "covers"
COVERS_DIR.mkdir(parents=True, exist_ok=True)

DEFAULT_DOWNLOAD_DIR = Path.home() / "Music" / "NeonWave Downloads"
DEFAULT_DOWNLOAD_DIR.mkdir(parents=True, exist_ok=True)

DB_PATH = DATA_DIR / "neonwave.db"
FRONTEND_DIST_DIR = BASE_DIR / "frontend" / "dist"

SUPPORTED_AUDIO_EXTENSIONS = {".mp3", ".flac", ".wav", ".ogg", ".m4a"}
