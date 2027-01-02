import { useQuery } from '@tanstack/react-query'
import { Circle, CircleCheck, Clock } from 'lucide-react'
import { useState } from 'react'
import { CheckDialog } from '@/components/check-dialog'
import { ErrorText } from '@/components/error-text'
import { FactSection } from '@/components/fact-section'
import { HealthPersonHint } from '@/components/health-person-section'
import { HealthRow, HiddenEntries } from '@/components/health-row'
import { PageHeader } from '@/components/page-header'
import { QueryStatus } from '@/components/query-status'
import { useHealthReminders } from '@/hooks/use-health-reminders'
import { useToday } from '@/hooks/use-today'
import { formatLongDate, formatUntil } from '@/lib/dates'
import {
  type CheckEntry,
  CHECKS_UPDATED,
  type ChecksFor,
  formatInterval,
  groupChecks,
} from '@/lib/health-checks'
import { healthQuery, useChangeHealth } from '@/lib/health-data'
import { CHANGE_ERROR } from '@/lib/messages'

const lastTime = ({ record }: CheckEntry) =>
  record?.last_date && `Zuletzt am ${formatLongDate(record.last_date)}`

/** The preventive checks that are recommended at the age of the signed-in person. */
export function HealthChecksPage() {
  const health = useQuery(healthQuery)
  const change = useChangeHealth()
  const today = useToday()
  const [openId, setOpenId] = useState<string>()
  useHealthReminders()

  const { birthday, checks_for } = health.data?.profile ?? {}
  const groups =
    health.data && birthday && checks_for
      ? groupChecks(birthday, checks_for as ChecksFor, health.data.checks, today)
      : undefined
  const open =
    groups &&
    Object.values(groups)
      .flat()
      .find(({ check }: CheckEntry) => check.id === openId)

  const list = (
    entries: CheckEntry[],
    icon: typeof Circle,
    details: (entry: CheckEntry) => (string | null | undefined)[],
    highlighted = false,
  ) => (
    <ul className="divide-y">
      {entries.map((entry) => (
        <li key={entry.check.id}>
          <HealthRow
            icon={icon}
            title={entry.check.name}
            details={details(entry)}
            highlighted={highlighted}
            onOpen={() => setOpenId(entry.check.id)}
          />
        </li>
      ))}
    </ul>
  )

  return (
    <>
      <PageHeader title="Vorsorge" />
      {change.isError && <ErrorText>{CHANGE_ERROR}</ErrorText>}
      {!health.data ? (
        <QueryStatus queries={[health]} />
      ) : !groups ? (
        <HealthPersonHint>
          Trag im Profil dein Geburtsdatum ein und für wen die Untersuchungen sein sollen. Dann siehst
          du hier, was für dich empfohlen wird. Andere im Haushalt sehen das nicht.
        </HealthPersonHint>
      ) : (
        <div className="grid gap-6">
          {groups.due.length > 0 ? (
            <FactSection title="Jetzt empfohlen" highlighted>
              {list(
                groups.due,
                Circle,
                (entry) => [
                  `Ab ${entry.stage.from} Jahren, ${formatInterval(entry.record?.interval_months ?? entry.stage.months)}`,
                  lastTime(entry),
                ],
                true,
              )}
            </FactSection>
          ) : (
            <p className="text-muted-foreground">Gerade steht nichts an.</p>
          )}
          {groups.later.length > 0 && (
            <FactSection title="Kommt noch">
              {list(groups.later, Clock, ({ due, stage }) => [
                due && `${formatUntil(due, today)} (ab ${stage.from})`,
              ])}
            </FactSection>
          )}
          {groups.done.length > 0 && (
            <FactSection title="Erledigt">
              {list(groups.done, CircleCheck, (entry) => [
                lastTime(entry),
                entry.due
                  ? `Wieder ab ${formatLongDate(entry.due)}`
                  : 'Keine weitere nötig',
              ])}
            </FactSection>
          )}
          {groups.hidden.length > 0 && (
            <HiddenEntries>{list(groups.hidden, Circle, (entry) => [lastTime(entry)])}</HiddenEntries>
          )}
          <p className="text-sm text-muted-foreground">
            Leistungen der gesetzlichen Krankenkassen, Stand {formatLongDate(CHECKS_UPDATED)}. Das ersetzt
            keine ärztliche Beratung: Bei Beschwerden, Krankheiten in der Familie oder starkem Rauchen
            gelten andere Empfehlungen.
          </p>
        </div>
      )}
      {open && (
        <CheckDialog
          key={open.check.id}
          entry={open}
          today={today}
          onChange={change.mutate}
          onClose={() => setOpenId(undefined)}
        />
      )}
    </>
  )
}
