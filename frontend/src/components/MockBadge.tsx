/** Penanda terlihat bahwa aplikasi memakai data tiruan, agar tidak disangka data transportasi nyata. */
export function MockBadge() {
  return (
    <div role="note" className="border-b border-warn-line bg-warn-bg text-center text-sm font-medium text-warn-ink">
      <p className="mx-auto max-w-6xl px-4 py-2">Mode data tiruan: rute, tarif, dan jawaban chatbot di bawah ini fiktif.</p>
    </div>
  )
}
