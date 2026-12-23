/** Hanya URL https absolut yang boleh jadi tautan. Isi jawaban dan sumber TIDAK tepercaya. */
export function safeUrl(url: string | undefined): string | null {
  return url && /^https:\/\//i.test(url) ? url : null
}

export function SafeLink({ url, children }: { url: string | undefined; children: React.ReactNode }) {
  const href = safeUrl(url)
  if (!href) return <span>{children}</span>
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-link underline">
      {children}
    </a>
  )
}
