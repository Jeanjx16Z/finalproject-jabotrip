"""Skema request dan response sesuai docs/API_CONTRACT.md."""
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class Health(BaseModel):
    status: Literal["ok"] = "ok"
    llm_configured: bool
    exa_configured: bool
    index_ready: bool


class Station(BaseModel):
    id: str
    name: str
    mode: str
    lines: list[str]


class RouteRequest(BaseModel):
    origin_id: str = Field(min_length=1, max_length=64)
    destination_id: str = Field(min_length=1, max_length=64)
    depart_at: str = Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    # Divalidasi di router agar mode tak didukung mendapat kode error khusus
    mode: str = "all"


class Step(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    from_: str = Field(alias="from")
    to: str
    mode: str
    line: str
    duration_min: int


class Route(BaseModel):
    labels: list[str]
    modes: list[str]
    depart_at: str
    arrive_at: str
    duration_min: int
    transfers: int
    fare_idr: int
    is_estimate: bool = True
    steps: list[Step]


class RouteResponse(BaseModel):
    routes: list[Route]


class ChatMessage(BaseModel):
    type: Literal["message"]
    session_id: UUID
    content: str = Field(min_length=1, max_length=1000)
