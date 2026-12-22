"""Uji manual chat lewat WebSocket. Jalankan uvicorn dulu.

Contoh: python scripts/chat_cli.py "halo"
"""
import asyncio
import json
import sys
import uuid

import websockets


async def main(pesan: str, url: str = "ws://localhost:8000/ws/chat") -> None:
    async with websockets.connect(url) as ws:
        await ws.send(json.dumps(
            {"type": "message", "session_id": str(uuid.uuid4()), "content": pesan}))
        while True:
            event = json.loads(await ws.recv())
            if event["type"] == "token":
                print(event["content"], end="", flush=True)
            else:
                print(f"\n[{event['type']}]", {k: v for k, v in event.items() if k != "type"})
            if event["type"] in ("done", "error"):
                return


if __name__ == "__main__":
    asyncio.run(main(" ".join(sys.argv[1:]) or "halo"))
