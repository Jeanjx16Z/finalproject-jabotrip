/** Bagian pembuka. Form pencarian menumpuk di tepi bawahnya (lihat RouteSearch). */
export function Hero() {
  return (
    <section id="beranda" className="bg-linear-to-br from-hero-from to-hero-to text-white">
      <div className="mx-auto max-w-6xl px-4 pt-14 pb-24 md:pt-20 md:pb-28">
        <h1 className="max-w-2xl text-3xl leading-tight font-bold md:text-5xl">
          Keliling Jabodetabek Tanpa Macet, Lebih Hemat &amp; Mudah
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-white/90 md:text-lg">
          Cari rute MRT dan LRT Jakarta dengan estimasi tarif dan jam tiba. Untuk KRL, TransJakarta, dan
          pertanyaan lain, tanyakan ke chatbot.
        </p>
      </div>
    </section>
  )
}
