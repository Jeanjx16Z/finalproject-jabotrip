"""Isolasi test dari .env dan data asli."""
import os

os.environ.update(DATA_DIR="app/sample_data", GOOGLE_API_KEY="", EXA_API_KEY="",
                  QDRANT_URL="http://localhost:1", QDRANT_API_KEY="", EXA_DOMAINS="")
