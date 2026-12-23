"""Isolasi test dari .env dan data asli."""
import os

os.environ.update(DATA_DIR="app/sample_data", GOOGLE_API_KEY="", EXA_API_KEY="",
                  QDRANT_URL="http://localhost:1", QDRANT_API_KEY="", EXA_DOMAINS="", BEST_CONFIG_PATH="")


import pytest  # noqa: E402


@pytest.fixture(autouse=True)
def reset_limiter():
    """Kosongkan rate limiter agar test tidak saling memengaruhi."""
    from app import main
    for limiter in (main.chat_limiter, main.routes_limiter, main.global_limiter):
        limiter.reset()
