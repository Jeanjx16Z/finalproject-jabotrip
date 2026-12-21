```
Baca AGENTS.md, docs/PRD.md, docs/TRD.md, docs/API_CONTRACT.md, docs/WORKFLOW.md, dan skill terkait di .claude/skills/. Jika salah satu tidak dapat diakses, minta saya melampirkannya.

Peran: Saya Atha, containerization. File: docker-compose.yml, Dockerfile, .env.example, README.md.

Tugas:
- Multi-stage build, user non-root, healthcheck, versi image dipin, .dockerignore.
- Compose sesuai tabel service di TRD; Nginx mem-proxy /api dan /ws (dengan header upgrade).
- Verifikasi dari clean clone: cp .env.example .env, isi key, docker compose up.
- M4: Cloudflare Tunnel; URL tampil di log.
- README: cara jalan, arsitektur, troubleshooting, bagian terlemah.
- Folder kode milik PIC lain jangan diubah selain Dockerfile.

Sebelum menulis kode atau dokumen: ringkas pemahaman, buat rencana per milestone, sebutkan ambiguitas, lalu tunggu persetujuan saya. Kerjakan satu milestone per branch.
```
