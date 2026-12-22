# Frontend JaboTrip

Butuh Node 22+. Jalankan `npm ci` sekali.

| Perintah | Kegunaan |
|---|---|
| `npm run dev` | Pakai backend asli di `http://localhost:8000` (ubah lewat `BACKEND_URL`) |
| `npm run dev:mock` | Tanpa backend; API dan chat ditiru di browser |
| `npm test` | Unit dan contract test |
| `npm run typecheck && npm run lint && npm run build` | Cek sebelum PR |

Menjalankan backend (PowerShell, dari folder `backend`):

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
uvicorn app.main:app --port 8000
```

Selama `data/` belum ada, backend memakai data contoh FIKTIF. Chat backend juga masih jawaban tiruan.
Di mode chat tiruan (`dev:mock`), ketik `/error`, `/ratelimit`, atau `/internal` untuk mencoba kondisi error.
