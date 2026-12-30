const BUILDINGS = [
  [10, 60], [60, 30], [120, 70], [170, 10], [225, 50], [285, 80], [335, 40],
] as const

function greeting(hour: number): string {
  if (hour >= 4 && hour < 11) return 'Selamat pagi 🌤️'
  if (hour >= 11 && hour < 15) return 'Selamat siang ☀️'
  if (hour >= 15 && hour < 18) return 'Selamat sore 🌇'
  return 'Selamat malam 🌙'
}

/** Bagian pembuka. Form pencarian menumpuk di tepi bawahnya (lihat RouteSearch). */
export function Hero() {
  return (
    <section id="beranda" className="relative overflow-hidden bg-linear-to-br from-hero-from to-hero-to text-white">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <svg viewBox="0 0 400 140" fill="currentColor" className="absolute right-4 bottom-0 w-1/2 max-w-lg opacity-20">
          {BUILDINGS.map(([x, y]) => (
            <rect key={x} x={x} y={y} width="45" height={140 - y} />
          ))}
        </svg>
        <div className="hero-rail" />
        <div className="hero-train">
          <i />
          <i />
          <i />
        </div>
      </div>
      <div className="relative mx-auto max-w-6xl px-4 pt-10 pb-28 md:pt-14 md:pb-32">
        <p className="mb-4 inline-block rounded-full bg-white/20 px-4 py-1.5 text-sm font-semibold">
          {greeting(new Date().getHours())}, mau ke mana?
        </p>
        <h1 className="max-w-2xl text-3xl leading-tight font-bold md:text-5xl">
          Keliling Jabodetabek Tanpa Macet, Lebih Hemat &amp; Mudah
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-white/90">
          Cari rute KRL, MRT, dan LRT dengan estimasi tarif dan jam tiba. Untuk TransJakarta dan pertanyaan lain,
          tanyakan ke chatbot.
        </p>
      </div>
    </section>
  )
}
