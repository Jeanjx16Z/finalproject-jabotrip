---
name: jabotrip-rag-docs
description: Gunakan saat menulis atau meninjau dokumen RAG dan data stasiun, tarif, atau rute Jabotrip.
---
## Dokumen `dokumen/<moda>-<topik>.md`
Frontmatter wajib: `doc_id`, `title`, `mode`, `source_url`, `retrieved_at` (YYYY-MM-DD).
Satu topik per heading `##`; tiap bagian dapat dipahami berdiri sendiri (sebut nama moda).

## Data `data/`
- `stations.json`: `id, name, mode, lines, source_url`
- `edges.json`: `from, to, line, mode, duration_min, distance_km, source_url` (termasuk edge `transfer`)
- `fares.json`: `mode, rule, params, source_url, retrieved_at`

## Aturan
- Hanya sumber resmi operator atau pemerintah. Jangan menyalin angka dari mockup.
- Data tidak ditemukan: tandai dan laporkan, jangan diisi perkiraan.
- Tulis ulang dengan kalimat sendiri.
