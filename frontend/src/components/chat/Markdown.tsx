import ReactMarkdown from 'react-markdown'

import { SafeLink } from './SafeLink'

export { SafeLink }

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
