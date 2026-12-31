import { infiniteQueryOptions, useMutation } from '@tanstack/react-query'
import {
  addMessage,
  applyMessage,
  type ChatData,
  type ChatMessage,
  type ChatPage,
} from '@/lib/chat-messages'
import { pendingChanges, registerOfflineChanges } from '@/lib/offline-changes'
import { queryClient } from '@/lib/query-client'
import { supabase } from '@/lib/supabase'

export const CHAT_KEY = ['chat']

const PAGE_SIZE = 30

/** The latest messages, and older ones page by page. */
export const chatQuery = infiniteQueryOptions({
  queryKey: CHAT_KEY,
  initialPageParam: null as number | null,
  getNextPageParam: (page: ChatPage) => page.before,
  queryFn: async ({ pageParam }): Promise<ChatPage> => {
    let query = supabase.from('chat_messages').select('*')
    if (pageParam !== null) query = query.lt('seq', pageParam)
    const { data } = await query
      .order('seq', { ascending: false })
      .limit(PAGE_SIZE)
      .throwOnError()
    const page = {
      messages: data,
      before: data.length === PAGE_SIZE ? data[PAGE_SIZE - 1].seq : null,
    }
    // Without this, a reload would remove messages that are still being sent.
    return pageParam === null ? pendingChanges<ChatMessage>(CHAT_KEY).reduce(addMessage, page) : page
  },
})

registerOfflineChanges<ChatData, ChatMessage>({
  key: CHAT_KEY,
  applyChange: applyMessage,
  // The database adds the author and the time. Ignoring duplicates makes it safe to send twice.
  sendChange: async ({ id, text }) => {
    await supabase
      .from('chat_messages')
      .upsert({ id, text }, { onConflict: 'id', ignoreDuplicates: true })
      .throwOnError()
  },
})

/** Sends a message. Shows at once and is sent when there is a connection. */
export function useSendMessage() {
  return useMutation<void, Error, ChatMessage>({ mutationKey: CHAT_KEY })
}

/** Keeps only the latest messages, so that not every reload and the storage include old ones. */
export function forgetOlderMessages() {
  queryClient.setQueryData<ChatData>(
    CHAT_KEY,
    (data) => data && { pages: data.pages.slice(0, 1), pageParams: data.pageParams.slice(0, 1) },
  )
}
