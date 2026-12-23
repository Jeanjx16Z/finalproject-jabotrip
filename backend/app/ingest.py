"""Ingestion idempoten: dokumen/*.md -> chunk -> embedding -> Qdrant.

Jalankan: python -m app.ingest
"""
import hashlib
import logging
import re
import sys
import time
import uuid
from collections.abc import Callable
from pathlib import Path

import yaml
from qdrant_client import QdrantClient, models

from app.config import Settings, get_settings

logger = logging.getLogger("jabotrip.ingest")
REQUIRED = ("doc_id", "title", "mode", "source_url", "retrieved_at")
BATCH = 50
Embed = Callable[[list[str]], list[list[float]]]


def parse(path: Path) -> tuple[dict, str]:
    # utf-8-sig menangani BOM dari editor Windows
    match = re.match(r"---\s*\n(.*?)\n---\s*\n(.*)", path.read_text(encoding="utf-8-sig"), re.S)
    meta = yaml.safe_load(match.group(1)) if match else None
    missing = [k for k in REQUIRED if not (meta or {}).get(k)]
    if missing:
        raise ValueError(f"{path.name}: frontmatter kurang {missing}")
    return {k: str(meta[k]) for k in REQUIRED}, match.group(2)


def chunk(body: str, size: int = 800, overlap: int = 100) -> list[str]:
    """Pecah per heading ##, lalu per ukuran dengan batas kata."""
    chunks = []
    for section in re.split(r"(?m)^(?=## )", body):
        text = section.strip()
        while len(text) > size:
            cut = text.rfind(" ", overlap + 1, size)
            cut = cut if cut > 0 else size
            chunks.append(text[:cut].strip())
            text = text[cut - overlap:].strip()
        if text:
            chunks.append(text)
    return chunks


def load_points(directory: Path, salt: str, size: int = 800) -> dict[str, dict]:
    points, seen = {}, set()
    for path in sorted(directory.glob("*.md")):
        if path.name.lower() == "readme.md":
            continue
        meta, body = parse(path)
        if meta["doc_id"] in seen:
            raise ValueError(f"doc_id ganda: {meta['doc_id']}")
        seen.add(meta["doc_id"])
        for text in chunk(body, size=size):
            payload = {**meta, "text": f"{meta['title']}\n{text}"}
            # ID mencakup metadata dan model, sehingga perubahan apa pun memicu embed ulang
            digest = hashlib.sha256((salt + repr(payload)).encode()).hexdigest()
            points[str(uuid.uuid5(uuid.NAMESPACE_URL, digest))] = payload
    return points


def _retry(fn: Callable, arg: list[str], attempts: int = 5):
    for i in range(attempts):
        try:
            return fn(arg)
        except Exception as exc:
            if i == attempts - 1:
                raise
            logger.warning("Embedding gagal (%s), ulang dalam %ds", type(exc).__name__, 2 ** (i + 2))
            time.sleep(2 ** (i + 2))


def sync(client: QdrantClient, embed: Embed, points: dict[str, dict], s: Settings) -> tuple[int, int]:
    """Samakan isi collection dengan korpus. Hasil: (ditambah, dihapus)."""
    name = s.qdrant_collection
    if client.collection_exists(name):
        if client.get_collection(name).config.params.vectors.size != s.embedding_dim:
            client.delete_collection(name)
    if not client.collection_exists(name):
        client.create_collection(name, vectors_config=models.VectorParams(
            size=s.embedding_dim, distance=models.Distance.COSINE))

    existing, offset = set(), None
    while True:
        records, offset = client.scroll(name, limit=256, offset=offset, with_payload=False)
        existing.update(str(r.id) for r in records)
        if offset is None:
            break

    new = [i for i in points if i not in existing]
    for start in range(0, len(new), BATCH):
        ids = new[start:start + BATCH]
        vectors = _retry(embed, [points[i]["text"] for i in ids])
        client.upsert(name, [models.PointStruct(id=i, vector=v, payload=points[i])
                             for i, v in zip(ids, vectors, strict=True)])
    # Hapus yang usang setelah upsert agar index tidak pernah kosong di tengah proses
    stale = list(existing - points.keys())
    if stale:
        client.delete(name, points_selector=models.PointIdsList(points=stale))
    return len(new), len(stale)


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    s = get_settings()
    key = s.google_api_key.get_secret_value()
    if not key:
        logger.warning("GOOGLE_API_KEY kosong, ingestion dilewati")
        return 0
    points = load_points(Path(s.docs_dir), f"{s.embedding_model}:{s.embedding_dim}", s.chunk_size)
    if not points:
        logger.warning("Tidak ada dokumen di %s, index tidak diubah", s.docs_dir)
        return 0

    from langchain_google_genai import GoogleGenerativeAIEmbeddings
    model = GoogleGenerativeAIEmbeddings(
        model=s.embedding_model, google_api_key=key, output_dimensionality=s.embedding_dim)
    qdrant = QdrantClient(url=s.qdrant_url, timeout=30,
                          api_key=s.qdrant_api_key.get_secret_value() or None)
    added, removed = sync(qdrant, model.embed_documents, points, s)
    logger.info("Selesai: %d chunk, +%d, -%d", len(points), added, removed)
    return 0


if __name__ == "__main__":
    sys.exit(main())
