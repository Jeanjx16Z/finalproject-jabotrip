/** Bagian pembuka. Form pencarian rute ditambahkan pada M1. */
export function Hero() {
  return (
    <section id="beranda" className="bg-linear-to-br from-hero-from to-hero-to text-white">
      <div className="mx-auto max-w-6xl px-4 py-14 md:py-20">
        <h1 className="max-w-2xl text-3xl leading-tight font-bold md:text-5xl">
          Keliling Jabodetabek Tanpa Macet, Lebih Hemat &amp; Mudah
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-white/90 md:text-lg">
          Cari rute KRL, MRT, dan LRT dengan estimasi tarif dan jam tiba. Untuk TransJakarta dan
          pertanyaan lain, tanyakan ke chatbot.
        </p>
      </div>
    </section>
  )
}
