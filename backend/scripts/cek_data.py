"""Cek kualitas data rute. Jalankan dari folder backend: python scripts/cek_data.py"""
import json
import sys
from collections import Counter, defaultdict, deque
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app.config import get_settings  # noqa: E402

folder = Path(get_settings().data_dir)
load = lambda n: json.loads((folder / n).read_text(encoding="utf-8"))
stations, edges, fares = load("stations.json"), load("edges.json"), load("fares.json")
names = {s["id"]: s["name"] for s in stations}

print("Stasiun per moda:", dict(Counter(s["mode"] for s in stations)))
print("Edge per moda   :", dict(Counter(e["mode"] for e in edges)))
dup = [i for i, c in Counter(s["id"] for s in stations).items() if c > 1]
print("ID ganda        :", dup or "tidak ada")
for label, rows in (("stasiun", stations), ("edge", edges), ("tarif", fares)):
    print(f"Tanpa source_url ({label}):", sum(1 for r in rows if not r.get("source_url")))

graph = defaultdict(set)
for e in edges:
    graph[e["from"]].add(e["to"])
    graph[e["to"]].add(e["from"])
print("Stasiun tanpa edge:", [names[i] for i in names if i not in graph] or "tidak ada")

seen, groups = set(), []
for start in names:
    if start in seen or start not in graph:
        continue
    queue, group = deque([start]), []
    seen.add(start)
    while queue:
        node = queue.popleft()
        group.append(node)
        for nxt in graph[node] - seen:
            seen.add(nxt)
            queue.append(nxt)
    groups.append(group)
print(f"Jaringan terpisah: {len(groups)}")
for g in sorted(groups, key=len, reverse=True):
    print(f"  {len(g)} stasiun, contoh: {', '.join(names[i] for i in g[:4])}")

for f in fares:
    if f["rule"] == "matrix":
        bad = {p for k in f["params"]["prices"] for p in k.split("|") if p not in names}
        print(f"Matriks tarif {f['mode']}: id tak dikenal =", sorted(bad) or "tidak ada")