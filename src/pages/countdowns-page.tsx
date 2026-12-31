import { Plus } from 'lucide-react'
import { useState } from 'react'
import { CountdownDialog } from '@/components/countdown-dialog'
import { CountdownRow } from '@/components/countdown-row'
import { ErrorText } from '@/components/error-text'
import { FactSection } from '@/components/fact-section'
import { PageHeader } from '@/components/page-header'
import { QueryStatus } from '@/components/query-status'
import { Button } from '@/components/ui/button'
import { useCountdownConfetti } from '@/hooks/use-countdown-confetti'
import { useNow } from '@/hooks/use-now'
import { type Countdown, type LinkData, splitCountdowns } from '@/lib/countdown'
import { useChangeCountdowns, useCountdowns } from '@/lib/countdowns'
import { CHANGE_ERROR } from '@/lib/messages'

export function CountdownsPage() {
  const { queries, countdowns, data } = useCountdowns()
  const change = useChangeCountdowns()
  const [creating, setCreating] = useState(false)
  const [openId, setOpenId] = useState<string>()
  const open = countdowns?.find(({ id }) => id === openId)

  return (
    <>
      <PageHeader
        title="Countdowns"
        action={
          <Button
            variant="ghost"
            aria-label="Neuer Countdown"
            className="size-11"
            disabled={!countdowns}
            onClick={() => setCreating(true)}
          >
            <Plus aria-hidden className="size-6" />
          </Button>
        }
      />
      {change.isError && <ErrorText>{CHANGE_ERROR}</ErrorText>}
      {!countdowns || !data ? (
        <QueryStatus queries={queries} />
      ) : countdowns.length === 0 ? (
        <div className="grid justify-items-center gap-4 py-6 text-center">
          <p className="text-muted-foreground">
            Zählt die Tage bis zum Urlaub oder seit einem besonderen Tag.
          </p>
          <Button className="h-11 text-base" onClick={() => setCreating(true)}>
            <Plus aria-hidden />
            Neuer Countdown
          </Button>
        </div>
      ) : (
        <CountdownSections countdowns={countdowns} data={data} onOpen={setOpenId} />
      )}
      {data && creating && (
        <CountdownDialog
          data={data}
          onChange={change.mutate}
          onClose={() => setCreating(false)}
        />
      )}
      {data && open && (
        <CountdownDialog
          key={open.id}
          countdown={open}
          data={data}
          onChange={change.mutate}
          onClose={() => setOpenId(undefined)}
        />
      )}
    </>
  )
}

interface CountdownSectionsProps {
  countdowns: Countdown[]
  data: LinkData
  onOpen: (id: string) => void
}

/** On its own, so that only the lists are drawn again every second. */
function CountdownSections({ countdowns, data, onOpen }: CountdownSectionsProps) {
  const now = useNow(true)
  const { down, up, over } = splitCountdowns(countdowns, data, now)
  useCountdownConfetti(down, now)
  const sections = [
    { title: 'Noch', entries: down },
    { title: 'Seit', entries: up },
    { title: 'Vorbei', entries: over },
  ]

  return (
    <div className="grid gap-6">
      {sections.map(
        ({ title, entries }) =>
          entries.length > 0 && (
            <FactSection key={title} title={title}>
              <ul className="divide-y">
                {entries.map((entry) => (
                  <li key={entry.countdown.id}>
                    <button
                      type="button"
                      className="block w-full text-left"
                      onClick={() => onOpen(entry.countdown.id)}
                    >
                      <CountdownRow entry={entry} now={now} over={entries === over} />
                    </button>
                  </li>
                ))}
              </ul>
            </FactSection>
          ),
      )}
    </div>
  )
}
