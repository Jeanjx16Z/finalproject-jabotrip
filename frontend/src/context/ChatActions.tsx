import { createContext, useContext } from 'react'

/** Aksi chat yang boleh dipicu komponen lain (mis. tombol "Tanya chatbot"). */
export interface ChatActions {
  /** Buka panel chat dan kirim pertanyaan ini. */
  ask: (question: string) => void
  /** Buka panel chat saja. */
  open?: () => void
  /** Buka panel chat dan isi kolom input tanpa mengirim. */
  compose?: (text: string) => void
}

const ChatActionsContext = createContext<ChatActions | null>(null)

export const ChatActionsProvider = ChatActionsContext.Provider

/** null bila chat belum tersedia; komponen harus menonaktifkan tombolnya, bukan membiarkannya mati diam-diam. */
export function useChatActions(): ChatActions | null {
  return useContext(ChatActionsContext)
}
