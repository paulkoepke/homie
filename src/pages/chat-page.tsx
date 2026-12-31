import { useInfiniteQuery, type UseInfiniteQueryResult } from '@tanstack/react-query'
import { Clock, SendHorizontal } from 'lucide-react'
import {
  type FormEvent,
  type KeyboardEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from 'react'
import { ErrorText } from '@/components/error-text'
import { PageHeader } from '@/components/page-header'
import { QueryStatus } from '@/components/query-status'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useOnline } from '@/hooks/use-online'
import { useToday } from '@/hooks/use-today'
import { chatQuery, forgetOlderMessages, useSendMessage } from '@/lib/chat'
import { type ChatMessage, isOnlyEmojis, messagesByDay } from '@/lib/chat-messages'
import { addDays, formatDate } from '@/lib/dates'
import { CHANGE_ERROR } from '@/lib/messages'
import { newRow } from '@/lib/new-row'
import { storedUserId, storedUserMetadata } from '@/lib/supabase'
import { cn } from '@/lib/utils'

const MAX_LENGTH = 4000

/** Fills the screen and scrolls its messages itself, see AppLayout. */
export function ChatPage() {
  const chat = useInfiniteQuery(chatQuery)
  const send = useSendMessage()
  const today = useToday()
  const scroller = useRef<HTMLDivElement>(null)
  const userId = storedUserId()
  // Only messages from now on are animated, not the ones that load.
  const [openedAt] = useState(() => new Date().toISOString())

  useEffect(() => forgetOlderMessages, [])

  function handleSend(text: string) {
    send.mutate({
      ...newRow(),
      text,
      user_id: userId ?? null,
      author_name: storedUserMetadata()?.name ?? '',
    })
    // The bottom, because the direction is reversed.
    scroller.current?.scrollTo({ top: 0 })
  }

  const days = messagesByDay(chat.data?.pages ?? [])

  return (
    <>
      <PageHeader title="Chat" />
      {!chat.data ? (
        <div className="flex-1">
          <QueryStatus queries={[chat]} />
        </div>
      ) : (
        // Reversed, the browser starts at the bottom and stays in place when older messages load.
        <div
          ref={scroller}
          data-own-scroll
          className="-mx-4 flex min-h-0 flex-1 flex-col-reverse overflow-y-auto overscroll-contain px-4"
        >
          {/* Pushes a few messages to the top. */}
          <div className="flex-1" />
          <div className="grid gap-4 pb-3">
            <OlderMessages chat={chat} scroller={scroller} />
            {days.length === 0 && (
              <p className="py-6 text-center text-muted-foreground">
                Noch keine Nachrichten. Schreib die erste!
              </p>
            )}
            {days.map(([day, messages]) => (
              <section key={day}>
                <h2 className="mb-2 text-center text-xs font-bold text-muted-foreground">
                  {formatChatDay(day, today)}
                </h2>
                <ol className="grid gap-1">
                  {messages.map((message, index) => (
                    <Message
                      key={message.id}
                      message={message}
                      own={message.user_id === userId}
                      isNew={new Date(message.created_at) > new Date(openedAt)}
                      first={!isSameAuthor(message, messages[index - 1])}
                    />
                  ))}
                </ol>
              </section>
            ))}
          </div>
        </div>
      )}
      {send.isError && <ErrorText>{CHANGE_ERROR}</ErrorText>}
      <MessageForm onSend={handleSend} />
    </>
  )
}

function formatChatDay(day: string, today: string): string {
  if (day === today) return 'Heute'
  if (day === addDays(today, -1)) return 'Gestern'
  return formatDate(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

// The name as well, all deleted accounts have the same empty id.
const isSameAuthor = (a: ChatMessage, b?: ChatMessage) =>
  a.user_id === b?.user_id && a.author_name === b?.author_name

interface OlderMessagesProps {
  chat: Pick<
    UseInfiniteQueryResult,
    'fetchNextPage' | 'hasNextPage' | 'isFetching' | 'isFetchNextPageError'
  >
  scroller: RefObject<HTMLDivElement | null>
}

/** Loads the next page shortly before the oldest message comes into view. */
function OlderMessages({ chat, scroller }: OlderMessagesProps) {
  const online = useOnline()
  const marker = useRef<HTMLDivElement>(null)
  const { fetchNextPage, hasNextPage, isFetching, isFetchNextPageError } = chat
  const canLoad = hasNextPage && online && !isFetching && !isFetchNextPageError

  useEffect(() => {
    if (!canLoad || !marker.current) return
    // Reports right away as well, in case the new page does not fill the screen.
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && void fetchNextPage(),
      { root: scroller.current, rootMargin: '400px 0px 0px' },
    )
    observer.observe(marker.current)
    return () => observer.disconnect()
  }, [canLoad, fetchNextPage, scroller])

  if (!hasNextPage) return null
  return (
    <div ref={marker} className="min-h-11 py-2 text-center text-sm text-muted-foreground">
      {!online ? (
        'Ältere Nachrichten gibt es nur mit Verbindung.'
      ) : isFetchNextPageError ? (
        <Button variant="outline" className="h-11" onClick={() => void fetchNextPage()}>
          Ältere Nachrichten laden
        </Button>
      ) : (
        'Lädt …'
      )}
    </div>
  )
}

interface MessageProps {
  message: ChatMessage
  own: boolean
  isNew: boolean
  /** Whether someone else wrote the one before. */
  first: boolean
}

function Message({ message, own, isNew, first }: MessageProps) {
  const { text, author_name, created_at, pending } = message
  return (
    <li
      className={cn(
        'max-w-[85%] rounded-2xl px-3 py-2',
        own
          ? 'justify-self-end rounded-br-sm bg-primary text-primary-foreground'
          : 'justify-self-start rounded-bl-sm border bg-card',
        first && 'mt-2',
        isNew && 'motion-safe:animate-pop',
        own ? 'origin-bottom-right' : 'origin-bottom-left',
      )}
    >
      {own ? (
        <span className="sr-only">Du</span>
      ) : (
        first && <p className="text-sm font-bold text-primary">{author_name}</p>
      )}
      <p
        className={cn(
          'break-words whitespace-pre-wrap',
          isOnlyEmojis(text) && 'text-4xl leading-tight',
          isOnlyEmojis(text) && isNew && 'motion-safe:animate-hop',
        )}
      >
        {text}
      </p>
      <p
        className={cn(
          'flex items-center justify-end gap-1 text-xs',
          own ? 'opacity-80' : 'text-muted-foreground',
        )}
      >
        {new Date(created_at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}
        {pending && <Clock role="img" aria-label="Wird gesendet" className="size-3" />}
      </p>
    </li>
  )
}

function MessageForm({ onSend }: { onSend: (text: string) => void }) {
  const [text, setText] = useState('')

  function submit() {
    if (!text.trim()) return
    onSend(text.trim())
    setText('')
  }

  function handleKeyDown(event: KeyboardEvent) {
    // On phones, Enter starts a new line, as in other messengers.
    const hasKeyboard = window.matchMedia('(pointer: fine)').matches
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing || !hasKeyboard) {
      return
    }
    event.preventDefault()
    submit()
  }

  return (
    <form
      onSubmit={(event: FormEvent) => {
        event.preventDefault()
        submit()
      }}
      className="flex items-end gap-2 py-3"
    >
      <Textarea
        aria-label="Nachricht"
        placeholder="Nachricht"
        rows={1}
        maxLength={MAX_LENGTH}
        className="max-h-32 min-h-11 resize-none bg-card"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={handleKeyDown}
      />
      <Button
        type="submit"
        aria-label="Senden"
        className="size-11"
        disabled={!text.trim()}
        // Keeps the keyboard of the phone open.
        onPointerDown={(event) => event.preventDefault()}
      >
        <SendHorizontal aria-hidden className="size-5" />
      </Button>
    </form>
  )
}
