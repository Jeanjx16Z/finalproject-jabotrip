"""Konfigurasi aplikasi dari environment variable."""
from functools import lru_cache

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    google_api_key: SecretStr = SecretStr("")
    exa_api_key: SecretStr = SecretStr("")
    llm_model: str = "gemini-3.5-flash-lite"
    embedding_model: str = "gemini-embedding-001"
    embedding_dim: int = 768
    qdrant_url: str = "http://localhost:6333"
    qdrant_api_key: SecretStr = SecretStr("")
    thinking_level: str = "medium"
    top_k: int = 5
    # Daftar domain resmi dipisah koma; kosong berarti web_search nonaktif
    exa_domains: str = ""
    # Keamanan. Aktifkan trust_proxy_headers hanya jika di belakang Nginx/Cloudflare
    trust_proxy_headers: bool = False
    allowed_origins: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8080"
    rate_chat_per_min: int = 10
    rate_routes_per_min: int = 60
    rate_global_per_hour: int = 300
    max_frame_bytes: int = 4096
    qdrant_collection: str = "jabotrip_docs"
    docs_dir: str = "../dokumen"
    data_dir: str = "../data"


    @property
    def exa_domain_list(self) -> list[str]:
        return [d.strip().lower() for d in self.exa_domains.split(",") if d.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
