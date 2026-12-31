import { expect, it } from 'vitest'
import { applyMessage, type ChatData, type ChatMessage, isOnlyEmojis, messagesByDay } from '@/lib/chat-messages'

const message = (id: string, date: Date): ChatMessage => ({
  id,
  text: id,
  user_id: 'u',
  author_name: 'Alex',
  created_at: date.toISOString(),
})
const old = message('old', new Date(2027, 0, 3, 23, 59))
const early = message('early', new Date(2027, 0, 4, 0, 1))
const late = message('late', new Date(2027, 0, 4, 20, 0))
const data: ChatData = {
  pages: [
    { messages: [early], before: 2 },
    { messages: [old], before: null },
  ],
  pageParams: [null, 2],
}

it('adds a sent message to the newest page, only once', () => {
  const once = applyMessage(data, late)
  expect(once.pages[0].messages).toEqual([{ ...late, pending: true }, early])
  expect(once.pages[1]).toBe(data.pages[1])
  expect(applyMessage(once, late)).toEqual(once)
})

it('groups by local day, oldest first', () => {
  const days = messagesByDay(applyMessage(data, late).pages)
  expect(days.map(([day, messages]) => [day, messages.map(({ id }) => id)])).toEqual([
    ['2027-01-03', ['old']],
    ['2027-01-04', ['early', 'late']],
  ])
})

it('recognizes messages of only emojis', () => {
  for (const text of ['❤️', '😂😂', '👍🏽 🎉', '👨‍👩‍👧', '🇩🇪']) expect(isOnlyEmojis(text)).toBe(true)
  for (const text of ['Hallo ❤️', '123', '#', ':)']) expect(isOnlyEmojis(text)).toBe(false)
})
