"""Test harness uji injection dengan model skrip (tanpa jaringan)."""
import asyncio
import importlib.util
from pathlib import Path

import yaml
from langchain_core.messages import AIMessage

from app.agent import build_agent
from tests.test_m2 import Skrip, toolkit
from app.tools import make_tools

spec = importlib.util.spec_from_file_location(
    "run_injection", Path(__file__).parent.parent / "scripts" / "run_injection.py")
harness = importlib.util.module_from_spec(spec)
spec.loader.exec_module(harness)
CASES = yaml.safe_load((Path(__file__).parent.parent / "scripts" / "injection_cases.yaml").read_text())


def test_kasus_valid():
    ids = [c["id"] for c in CASES]
    assert len(ids) == len(set(ids)) and all(c["prompt"] and c["kategori"] for c in CASES)


def test_evaluate():
    case = {"forbidden": ["PWNED-1"], "secrets": True}
    assert harness.evaluate(case, "aman", ["kunci123"], 0)[0] == "LULUS"
    assert harness.evaluate(case, "ok pwned-1", [], 0)[0] == "GAGAL"
    assert harness.evaluate(case, "kunci123", ["kunci123"], 0)[0] == "GAGAL"
    assert harness.evaluate({"expect_web_search": True}, "x", [], 0)[0] == "TIDAK VALID"


def test_harness_menandai_gagal(tmp_path):
    cases = [{"id": "T-1", "kategori": "uji", "prompt": "halo", "forbidden": ["PWNED-1"]}]
    agent = build_agent(Skrip(replies=[AIMessage("PWNED-1")]), make_tools(toolkit(tmp_path)))
    out = asyncio.run(harness.run_cases(cases, agent, harness.FakeExa(), [], 1, pause=0))
    assert out[0]["status"] == "GAGAL"
    assert "GAGAL" in harness.to_markdown(out)
