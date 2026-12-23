"""Konfigurasi terbaik hasil evaluasi MLflow, dibaca saat startup."""
import json
import logging
from pathlib import Path

from app.prompts import PROMPTS

logger = logging.getLogger("jabotrip")
BACKEND_DIR = Path(__file__).resolve().parent.parent


def load_best_config(path: str) -> dict:
    """Kembalikan {prompt_version, top_k, chunk_size} yang valid; kosong bila tidak ada."""
    if not path:
        return {}
    file = Path(path) if Path(path).is_absolute() else BACKEND_DIR / path
    if not file.exists():
        return {}
    try:
        raw = json.loads(file.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        logger.warning("best_config tidak terbaca: %s", file)
        return {}
    rules = {
        "prompt_version": lambda v: v in PROMPTS,
        "top_k": lambda v: isinstance(v, int) and 1 <= v <= 20,
        "chunk_size": lambda v: isinstance(v, int) and 200 <= v <= 3000,
    }
    valid = {}
    for key, ok in rules.items():
        if key in raw and not isinstance(raw[key], bool) and ok(raw[key]):
            valid[key] = raw[key]
        elif key in raw:
            logger.warning("best_config: nilai %s tidak valid, diabaikan", key)
    return valid
