---
name: jabotrip-security-test
description: Gunakan saat menguji prompt injection, sanitasi output, atau mengubah system prompt dan tool Jabotrip.
---
1. Ambil kasus dari `docs/SECURITY.md`.
2. Uji hanya terhadap instance Jabotrip milik tim.
3. Simpan fixture dokumen berbahaya di `backend/tests/fixtures/`, jangan di `dokumen/`.
4. Otomatiskan assertion yang deterministik; review manual sisanya.
5. Catat hasil apa adanya, termasuk yang gagal, lalu uji ulang setelah perbaikan.
