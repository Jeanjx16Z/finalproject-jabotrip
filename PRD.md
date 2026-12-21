# PRD: Jabotrip

## Masalah dan tujuan
Informasi transportasi umum Jabodetabek tersebar antar operator. Jabotrip menyediakan pencarian rute dan chatbot dengan jawaban bersumber.

## Pengguna
Komuter, pendatang, dan wisatawan. Bahasa utama: Indonesia.

## Scope
**Masuk:** TransJakarta, Mikrotrans, KRL, MRT, LRT Jakarta, LRT Jabodebek, KA Bandara di Jabodetabek.

**Keluar:** kendaraan pribadi, ojol, taksi, luar Jabodetabek, pelacakan real-time, pembelian tiket, akun pengguna.

## Fitur
| ID | Fitur | Prioritas |
|---|---|---|
| F1 | Chatbot mengambang: streaming, sumber terlihat | P0 |
| F2 | Agent memutuskan sendiri kapan retrieval | P0 |
| F3 | Penolakan sopan untuk di luar scope | P0 |
| F4 | Form rute (KRL, MRT, LRT): estimasi tarif, durasi, transit | P0 |
| F5 | Ingestion dokumen otomatis saat compose up | P0 |
| F6 | Rute populer, info tarif, dark mode, responsif | P1 |
| F7 | Halaman Peta Rute (gambar statis) | P2 |

Tab TransJakarta pada mockup mengarahkan pengguna ke chatbot.

## Acceptance criteria
- Pertanyaan faktual memanggil retrieval dan menampilkan minimal 1 sumber.
- Sapaan tidak memanggil retrieval.
- Info tidak ditemukan dijawab "tidak tahu", bukan dikarang.
- Tarif dan durasi rute selalu berlabel estimasi.
- Tanpa API key, aplikasi tetap start dan menampilkan pesan konfigurasi.

## Pemetaan rubrik
| Rubrik | Pemenuhan | PIC |
|---|---|---|
| 1 Pipeline otomatis | Service `ingest` | Ekon, Jeasen |
| 2 Model | Tanpa training; evaluasi LLM dengan set tuning/holdout | Jeasen |
| 3 Agentic RAG | LangGraph + sumber di UI | Jeasen, Darryl |
| 4 Compose | Clean clone + `.env` | Atha |
| 5 Public URL | Cloudflare Tunnel (fase M4) | Atha |
| 6 MLflow | Multi-run + registrasi konfigurasi terbaik | Jeasen |
| 7 Injection | Test case + defense terdokumentasi | Darryl, Jeasen |

## Risiko dan bagian terlemah
- Rubrik 2 meminta model terlatih: **perlu persetujuan tutor**.
- `.env` adalah satu langkah manual: beri tahu tutor, kirim key lewat jalur privat.
- Data statis dapat usang; tidak ada jadwal real-time.
- Bergantung pada kuota API eksternal.
- Pertahanan prompt injection tidak menjamin 100%.
