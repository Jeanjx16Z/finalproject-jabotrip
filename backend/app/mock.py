"""Chat tiruan sampai agent tersedia (M2)."""
import asyncio
from collections.abc import AsyncIterator


async def chat(content: str) -> AsyncIterator[dict]:
    """Hasilkan event chat. Ketik /error untuk menguji tampilan error."""
    if content == "/error":
        yield {"type": "error", "code": "LLM_NOT_CONFIGURED", "message": "API key belum diisi."}
        return
    yield {"type": "status", "stage": "thinking"}
    for token in ("Ini ", "jawaban ", "tiruan."):
        await asyncio.sleep(0.05)
        yield {"type": "token", "content": token}
    yield {"type": "sources", "sources": [{
        "title": "Sumber contoh", "url": "https://example.com",
        "snippet": "Cuplikan tiruan.", "origin": "dokumen"}]}
    yield {"type": "done"}
