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
    qdrant_collection: str = "jabotrip_docs"
    docs_dir: str = "../dokumen"
    data_dir: str = "../data"


    @property
    def exa_domain_list(self) -> list[str]:
        return [d.strip().lower() for d in self.exa_domains.split(",") if d.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
