import ReactMarkdown from 'react-markdown'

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

/** Markdown tanpa raw HTML. Gambar dibuang agar browser tidak diam-diam memanggil server lain. */
export function Markdown({ text }: { text: string }) {
  return (
    <div className="space-y-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_pre]:overflow-x-auto [&_ul]:list-disc [&_ul]:pl-5">
      <ReactMarkdown
        skipHtml
        disallowedElements={['img']}
        components={{ a: ({ href, children }) => <SafeLink url={href}>{children}</SafeLink> }}
      >
        {text}
      </ReactMarkdown>
    </div>
  )
}
