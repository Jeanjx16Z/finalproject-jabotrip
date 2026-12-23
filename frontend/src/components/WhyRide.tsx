/**
 * Alasan naik transportasi umum. Sengaja kualitatif tanpa angka: tidak ada klaim hemat/emisi
 * yang bisa dibuktikan di sini, dan tidak ada janji jadwal real-time (PRD: non-goal).
 */
const REASONS = [
  { icon: '💰', title: 'Hemat Biaya', text: 'Tarif transportasi umum umumnya lebih terjangkau dibanding bensin, parkir, dan tol.' },
  { icon: '🚦', title: 'Bebas Macet', text: 'KRL, MRT, dan LRT berjalan di jalurnya sendiri, jadi tidak ikut terjebak kemacetan jalan raya.' },
  { icon: '🌿', title: 'Ramah Lingkungan', text: 'Emisi per penumpang umumnya lebih rendah dibanding kendaraan pribadi.' },
  { icon: '⏱️', title: 'Waktu Lebih Terduga', text: 'Jalur khusus membuat waktu tempuh lebih mudah diperkirakan. Hasil di sini berupa estimasi, bukan jadwal real-time.' },
]

export function WhyRide() {
  return (
    <section aria-labelledby="kenapa-judul" className="mx-auto max-w-6xl px-4 py-10">
      <h2 id="kenapa-judul" className="mb-4 text-2xl font-bold">
        Kenapa Naik Transportasi Umum?
      </h2>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {REASONS.map((r) => (
          <li key={r.title} className="rounded-2xl border border-line bg-surface p-5">
            <span aria-hidden="true" className="mb-2 block text-3xl">{r.icon}</span>
            <h3 className="font-bold">{r.title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted">{r.text}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
