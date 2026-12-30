import { useChatActions } from '../context/ChatActions'
import { ModeLogo } from './ModeLogo'

/**
 * Tarif & Info. Angka disalin dari folder dokumen/ tim (bukan dari mockup), masing-masing dengan
 * tautan sumber. Perbarui bersama dokumennya bila tarif berubah.
 */
const OPERATORS = [
  {
    name: 'KRL Commuter Line',
    mode: 'krl',
    fare: 'Rp3.000 untuk 25 km pertama, lalu tambah Rp1.000 per 10 km berikutnya.',
    source: 'https://peraturan.go.id/files/bn463-2020.pdf',
    question: 'Berapa tarif dan jam operasional KRL Commuter Line?',
  },
  {
    name: 'TransJakarta',
    mode: 'transjakarta',
    fare: 'Data tarif belum ada di dokumen kami.',
    source: null,
    question: 'Berapa tarif dan jam operasional TransJakarta?',
  },
  {
    name: 'MRT Jakarta',
    mode: 'mrt',
    fare: 'Rp3.000 sampai Rp14.000, tergantung stasiun asal dan tujuan.',
    source: 'https://jdih.jakarta.go.id/link/download-fulltext/4990',
    question: 'Berapa tarif dan jam operasional MRT Jakarta?',
  },
  {
    name: 'LRT Jakarta',
    mode: 'lrt',
    fare: 'Rp5.000 untuk semua pasangan stasiun.',
    source: 'https://lrtjakarta.co.id/schedule',
    question: 'Berapa tarif dan jam operasional LRT Jakarta?',
  },
]

export function FareInfo() {
  const chat = useChatActions()
  return (
    <section id="tarif-info" aria-labelledby="tarif-judul" className="mx-auto max-w-6xl px-4 py-10">
      <h2 id="tarif-judul" className="text-2xl font-bold">
        Tarif &amp; Info Singkat
      </h2>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {OPERATORS.map((op) => (
          <li key={op.name} className="flex flex-col justify-between gap-4 rounded-2xl border border-line bg-surface p-5">
            <div className="flex items-center gap-2">
              <ModeLogo mode={op.mode} size="size-9" />
              <h3 className="font-bold">{op.name}</h3>
            </div>
            <p className="text-sm text-muted">
              {op.fare}{' '}
              {op.source && (
                <a href={op.source} target="_blank" rel="noopener noreferrer" className="text-link underline">
                  Sumber
                </a>
              )}
            </p>
            <button
              type="button"
              disabled={!chat}
              title={chat ? undefined : 'Segera hadir lewat chatbot'}
              onClick={() => chat?.ask(op.question)}
              className="rounded-lg border border-primary px-3 py-2 text-sm font-semibold text-link enabled:hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-60"
            >
              Tanya tarif &amp; jam operasional
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-muted">Catatan: menurut dokumen per Desember 2026. Periksa info resmi operator sebelum berangkat.</p>
    </section>
  )
}
