import type { InfiniteData } from '@tanstack/react-query'
import { toDateString } from '@/lib/dates'
import type { Row } from '@/lib/row'

export type ChatMessage = Omit<Row<'chat_messages'>, 'seq'> & {
  /** Not confirmed by the server yet. */
  pending?: boolean
}

export interface ChatPage {
  /** Newest first. */
  messages: ChatMessage[]
  /** Older messages come before this one, null at the start of the chat. */
  before: number | null
}

/** The newest page first. */
export type ChatData = InfiniteData<ChatPage, number | null>

/** Adds a message that is being sent, unless the page already has it from the server. */
export function addMessage(page: ChatPage, message: ChatMessage): ChatPage {
  if (page.messages.some(({ id }) => id === message.id)) return page
  return { ...page, messages: [{ ...message, pending: true }, ...page.messages] }
}

/** Applying the same message twice gives the same result as applying it once. */
export function applyMessage(data: ChatData, message: ChatMessage): ChatData {
  const [newest, ...older] = data.pages
  return { ...data, pages: [addMessage(newest, message), ...older] }
}

const EMOJIS = /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|\p{Emoji_Modifier}|\u200d|\ufe0f|\s)+$/u

/** Messages of nothing but emojis are shown large. */
export const isOnlyEmojis = (text: string) => EMOJIS.test(text)

/** All loaded messages by local day, oldest first. */
export function messagesByDay(pages: ChatPage[]): [string, ChatMessage[]][] {
  const days = new Map<string, ChatMessage[]>()
  for (const message of pages.flatMap((page) => page.messages).reverse()) {
    const day = toDateString(new Date(message.created_at))
    const messages = days.get(day)
    if (messages) messages.push(message)
    else days.set(day, [message])
  }
  return [...days]
}
