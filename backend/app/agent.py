"""Agent LangGraph: LLM memutuskan sendiri kapan memakai tool."""
import asyncio
import logging
from collections import OrderedDict
from collections.abc import AsyncIterator
from functools import lru_cache

from langchain.agents import create_agent
from langchain.agents.middleware import ToolCallLimitMiddleware
from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, ToolMessage
from langgraph.errors import GraphRecursionError
from qdrant_client import QdrantClient

from app.config import get_settings
from app.prompts import PROMPTS, get_prompt
from app.routing import get_network
from app.tools import Toolkit, make_tools
from pathlib import Path
from app.landmarks import Landmarks


logger = logging.getLogger("jabotrip.agent")


SYSTEM_PROMPT = PROMPTS["v2"]  # versi bawaan; versi aktif dipilih lewat Settings.prompt_version

MAX_HISTORY = 20       # pesan per sesi (10 giliran)
MAX_SESSIONS = 200     # batas memori
MAX_TOOL_CALLS = 4     # batas lunak: model diminta menjawab dengan data yang ada
RECURSION_LIMIT = 25   # batas keras sebagai pengaman
TIMEOUT_S = 60
STAGE = {"search_docs": "searching", "web_search": "searching",
         "find_route": "routing", "find_place_access": "searching"}

_sessions: OrderedDict[str, list[BaseMessage]] = OrderedDict()
_slots = asyncio.Semaphore(5)  # batasi pemanggilan LLM paralel demi kuota


@lru_cache
def get_agent():
    from exa_py import Exa
    from langchain_google_genai import ChatGoogleGenerativeAI, GoogleGenerativeAIEmbeddings

    s = get_settings()
    key = s.google_api_key.get_secret_value()
    embeddings = GoogleGenerativeAIEmbeddings(
        model=s.embedding_model, google_api_key=key, output_dimensionality=s.embedding_dim)
    exa_key = s.exa_api_key.get_secret_value()
    toolkit = Toolkit(
        settings=s,
        qdrant=QdrantClient(url=s.qdrant_url, timeout=15,
                            api_key=s.qdrant_api_key.get_secret_value() or None),
        embed_query=lambda q: embeddings.embed_query(q, task_type="RETRIEVAL_QUERY"),
        network=get_network(),
        exa=Exa(api_key=exa_key) if exa_key else None,
        landmarks=Landmarks.load(Path(s.data_dir) / "landmarks.json"),
    )
    # Parameter sampling hanya diteruskan bila diatur eksplisit (None = default model)
    opsi = {k: v for k, v in (("temperature", s.temperature),
                              ("max_output_tokens", s.max_output_tokens)) if v is not None}
    model = ChatGoogleGenerativeAI(model=s.llm_model, google_api_key=key,
                                   thinking_level=s.thinking_level, max_retries=2, timeout=45,
                                   **opsi)
    return build_agent(model, make_tools(toolkit))


def build_agent(model, tools, prompt: str | None = None):
    limiter = ToolCallLimitMiddleware(run_limit=MAX_TOOL_CALLS, exit_behavior="continue")
    return create_agent(model, tools, middleware=[limiter],
                        system_prompt=prompt or get_prompt(get_settings().prompt_version))


def _error(code: str, message: str) -> dict:
    return {"type": "error", "code": code, "message": message}


def _remember(session_id: str, user: str, answer: str) -> None:
    history = _sessions.pop(session_id, [])
    history += [HumanMessage(user), AIMessage(answer)]
    _sessions[session_id] = history[-MAX_HISTORY:]
    while len(_sessions) > MAX_SESSIONS:
        _sessions.popitem(last=False)


async def run_chat(session_id: str, content: str, agent=None) -> AsyncIterator[dict]:
    """Hasilkan event chat sesuai docs/API_CONTRACT.md."""
    if agent is None:
        if not get_settings().google_api_key.get_secret_value():
            yield _error("LLM_NOT_CONFIGURED", "API key belum diisi.")
            return
        agent = get_agent()

    messages = [*_sessions.get(session_id, []), HumanMessage(content)]
    answer: list[str] = []
    sources: dict[tuple, dict] = {}
    yield {"type": "status", "stage": "thinking"}
    try:
        async with _slots, asyncio.timeout(TIMEOUT_S):
            async for mode, data in agent.astream(
                    {"messages": messages}, config={"recursion_limit": RECURSION_LIMIT},
                    stream_mode=["messages", "updates"]):
                if mode == "messages":
                    chunk, meta = data
                    if (meta.get("langgraph_node") == "model" and isinstance(chunk, AIMessage)
                            and not chunk.tool_calls
                            and not getattr(chunk, "tool_call_chunks", None) and chunk.text):
                        answer.append(chunk.text)
                        yield {"type": "token", "content": chunk.text}
                    continue
                for update in data.values():
                    for msg in (update or {}).get("messages", []):
                        if isinstance(msg, AIMessage):
                            for call in msg.tool_calls:
                                yield {"type": "status", "stage": STAGE.get(call["name"], "thinking")}
                        elif isinstance(msg, ToolMessage) and msg.artifact:
                            for src in msg.artifact:
                                sources.setdefault((src["origin"], src["url"] or src["title"]), src)
    except GraphRecursionError:
        yield _error("INTERNAL", "Pertanyaan terlalu kompleks, coba lebih spesifik.")
        return
    except TimeoutError:
        yield _error("INTERNAL", "Waktu pemrosesan habis, coba lagi.")
        return
    except Exception as exc:
        logger.exception("Agent gagal")
        limited = "429" in str(exc) or "RESOURCE_EXHAUSTED" in str(exc)
        yield (_error("RATE_LIMITED", "Kuota model sedang penuh, coba lagi sebentar.") if limited
               else _error("INTERNAL", "Terjadi kesalahan internal."))
        return

    if not answer:
        yield _error("INTERNAL", "Model tidak menghasilkan jawaban.")
        return
    _remember(session_id, content, "".join(answer))
    if sources:
        yield {"type": "sources", "sources": list(sources.values())}
    yield {"type": "done"}
