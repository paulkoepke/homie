import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { ErrorText } from '@/components/error-text'
import { FactSection } from '@/components/fact-section'
import { PageHeader } from '@/components/page-header'
import { QueryStatus } from '@/components/query-status'
import { SubscriptionDialog } from '@/components/subscription-dialog'
import { Button } from '@/components/ui/button'
import { useToday } from '@/hooks/use-today'
import { formatLongDate } from '@/lib/dates'
import { formatEuros } from '@/lib/euros'
import { CHANGE_ERROR } from '@/lib/messages'
import {
  isEnded,
  monthlyTotal,
  nextCancellation,
  priceOn,
  type Subscription,
  totalPaid,
} from '@/lib/subscription'
import { subscriptionsQuery, useChangeSubscriptions } from '@/lib/subscriptions'

export function SubscriptionsPage() {
  const subscriptions = useQuery(subscriptionsQuery)
  const change = useChangeSubscriptions()
  const today = useToday()
  const [creating, setCreating] = useState(false)
  const [openId, setOpenId] = useState<string>()

  const sorted = subscriptions.data?.toSorted((a, b) => a.name.localeCompare(b.name, 'de')) ?? []
  const running = sorted.filter((subscription) => !isEnded(subscription, today))
  const ended = sorted.filter((subscription) => isEnded(subscription, today))
  const open = sorted.find(({ id }) => id === openId)

  const list = (entries: Subscription[]) => (
    <ul className="divide-y">
      {entries.map((subscription) => (
        <li key={subscription.id}>
          <SubscriptionRow
            subscription={subscription}
            today={today}
            onOpen={() => setOpenId(subscription.id)}
          />
        </li>
      ))}
    </ul>
  )

  return (
    <>
      <PageHeader
        title="Abos"
        action={
          <Button
            variant="ghost"
            aria-label="Neues Abo"
            className="size-11"
            disabled={!subscriptions.data}
            onClick={() => setCreating(true)}
          >
            <Plus aria-hidden className="size-6" />
          </Button>
        }
      />
      {change.isError && <ErrorText>{CHANGE_ERROR}</ErrorText>}
      {!subscriptions.data ? (
        <QueryStatus queries={[subscriptions]} />
      ) : sorted.length === 0 ? (
        <div className="grid justify-items-center gap-4 py-6 text-center">
          <p className="text-muted-foreground">
            Tragt eure Abos ein und seht, was sie kosten und wann ihr sie kündigen könnt.
          </p>
          <Button className="h-11 text-base" onClick={() => setCreating(true)}>
            <Plus aria-hidden />
            Neues Abo
          </Button>
        </div>
      ) : (
        <div className="grid gap-6">
          <div className="rounded-xl border bg-card px-4 py-3">
            <p className="text-sm text-muted-foreground">Zusammen pro Monat</p>
            <p className="font-heading text-xl font-medium">
              {formatEuros(monthlyTotal(sorted, today))}
            </p>
          </div>
          {running.length > 0 && <FactSection title="Laufend">{list(running)}</FactSection>}
          {ended.length > 0 && <FactSection title="Beendet">{list(ended)}</FactSection>}
        </div>
      )}
      {creating && (
        <SubscriptionDialog
          today={today}
          onChange={change.mutate}
          onClose={() => setCreating(false)}
        />
      )}
      {open && (
        <SubscriptionDialog
          key={open.id}
          subscription={open}
          today={today}
          onChange={change.mutate}
          onClose={() => setOpenId(undefined)}
        />
      )}
    </>
  )
}

interface SubscriptionRowProps {
  subscription: Subscription
  today: string
  onOpen: () => void
}

function SubscriptionRow({ subscription, today, onOpen }: SubscriptionRowProps) {
  const { name, start_date, end_date } = subscription
  return (
    <button
      type="button"
      className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left"
      onClick={onOpen}
    >
      <span className="min-w-0 flex-1">
        <span className="block font-heading text-lg font-medium break-words">{name}</span>
        <span className="block text-sm text-muted-foreground">
          {formatEuros(priceOn(subscription, end_date && end_date < today ? end_date : today))} pro
          Monat, {start_date > today ? 'ab' : 'seit'} {formatLongDate(start_date)}
        </span>
        <span className="block text-sm text-muted-foreground">
          {end_date
            ? `Gekündigt zum ${formatLongDate(end_date)}`
            : `Kündbar zum ${formatLongDate(nextCancellation(subscription, today).end)}`}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block text-sm text-muted-foreground">Bisher bezahlt</span>
        <span className="block font-medium tabular-nums">
          {formatEuros(totalPaid(subscription, today))}
        </span>
      </span>
    </button>
  )
}
