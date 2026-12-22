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

Selama `data/stations.json` belum ada, backend memakai data rute contoh FIKTIF.
Chat asli butuh `GOOGLE_API_KEY` di `backend/.env`; tanpa itu muncul error "Chatbot belum aktif".
Di mode chat tiruan (`dev:mock`), ketik `/error`, `/ratelimit`, atau `/internal` untuk mencoba kondisi error.
