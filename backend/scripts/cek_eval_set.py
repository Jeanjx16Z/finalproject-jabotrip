"""Cek format eval_set.jsonl. Jalankan dari folder backend: python scripts/cek_eval_set.py"""
import json
import re
import sys
from collections import Counter
from pathlib import Path

path = Path(sys.argv[1] if len(sys.argv) > 1 else "../evaluation/eval_set.jsonl")
WAJIB = ("id", "kategori", "pertanyaan", "jawaban_acuan", "tool_diharapkan")
TOOL = {"search_docs", "find_route", "tidak_ada"}

doc_ids = set()
for md in Path("../dokumen").glob("*.md"):
    m = re.search(r"^doc_id:\s*(\S+)", md.read_text(encoding="utf-8-sig"), re.M)
    if m:
        doc_ids.add(m.group(1).strip("'\""))

masalah, items = [], []
for n, line in enumerate(path.read_bytes().decode("utf-8-sig").splitlines(), 1):
    if not line.strip():
        continue
    try:
        item = json.loads(line)
    except json.JSONDecodeError as exc:
        masalah.append(f"baris {n}: JSON rusak ({exc.msg})")
        continue
    items.append(item)
    if kurang := [k for k in WAJIB if k not in item]:
        masalah.append(f"baris {n}: field kurang {kurang}")
    if item.get("tool_diharapkan") not in TOOL:
        masalah.append(f"{item.get('id')}: tool_diharapkan tidak dikenal")
    for d in item.get("dokumen_sumber", []):
        if d != "graph" and d not in doc_ids:
            masalah.append(f"{item.get('id')}: doc_id '{d}' tidak ada di dokumen/")

ganda = [k for k, c in Counter(i.get("id") for i in items).items() if c > 1]
if ganda:
    masalah.append(f"id ganda: {ganda}")
print(f"{len(items)} soal | per kategori: {dict(Counter(i.get('kategori') for i in items))}")
print("\n".join(masalah) if masalah else "Format valid")
