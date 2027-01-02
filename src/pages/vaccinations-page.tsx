import { useQuery } from '@tanstack/react-query'
import { CircleAlert, CircleHelp, Clock, type LucideIcon, Plus, ShieldCheck, Syringe } from 'lucide-react'
import { useState } from 'react'
import { ErrorText } from '@/components/error-text'
import { FactSection } from '@/components/fact-section'
import { HealthPersonHint } from '@/components/health-person-section'
import { HealthRow, HiddenEntries } from '@/components/health-row'
import { PageHeader } from '@/components/page-header'
import { QueryStatus } from '@/components/query-status'
import { Button } from '@/components/ui/button'
import { VaccinationDialog, VaccineDialog } from '@/components/vaccination-dialogs'
import { useHealthReminders } from '@/hooks/use-health-reminders'
import { useToday } from '@/hooks/use-today'
import { formatLongDate, formatUntil, latestFirst } from '@/lib/dates'
import { healthQuery, useChangeHealth } from '@/lib/health-data'
import { CHANGE_ERROR } from '@/lib/messages'
import {
  diseaseName,
  type Vaccination,
  VACCINES_UPDATED,
  type VaccineState,
  type VaccineStatus,
  vaccineStatuses,
} from '@/lib/vaccines'

const sections: { state: VaccineState; title: string; icon: LucideIcon }[] = [
  { state: 'due', title: 'Überfällig', icon: CircleAlert },
  { state: 'missing', title: 'Kein vollständiger Eintrag', icon: CircleHelp },
  { state: 'protected', title: 'Geschützt', icon: ShieldCheck },
  { state: 'later', title: 'Kommt noch', icon: Clock },
]

function describe({ state, due, count, last, rule, setting }: VaccineStatus, today: string) {
  const since = last && `Zuletzt am ${formatLongDate(last.date)}`
  switch (state) {
    case 'due':
      return [due === today ? 'Heute fällig' : due && `Fällig seit ${formatLongDate(due)}`, since]
    case 'missing':
      if (setting?.complete) return ['Die letzte Auffrischung ist nicht eingetragen']
      return count === 0
        ? [rule?.yearly ? 'Jedes Jahr im Herbst empfohlen' : 'Empfohlen, noch nichts eingetragen']
        : [since, 'Frühere Impfungen fehlen oder sind nicht bestätigt']
    case 'protected':
      return [due ? `Nächste ab ${formatLongDate(due)}` : 'Vollständig', since]
    case 'later':
      return [due && `${formatUntil(due, today)}${rule ? ` (ab ${rule.from})` : ''}`]
  }
}

type Form = { key: number; initial?: Partial<Vaccination> }

/** The vaccination card of the signed-in person. */
export function VaccinationsPage() {
  const health = useQuery(healthQuery)
  const change = useChangeHealth()
  const today = useToday()
  const [form, setForm] = useState<Form>()
  const [openId, setOpenId] = useState<string>()
  const [openDisease, setOpenDisease] = useState<string>()
  useHealthReminders()

  const birthday = health.data?.profile.birthday
  const shots = latestFirst(health.data?.vaccinations ?? [])
  const statuses =
    health.data && birthday
      ? vaccineStatuses(birthday, shots, health.data.settings, today)
      : undefined
  const hidden = statuses?.filter(({ setting }) => setting?.hidden) ?? []
  const openShot = shots.find(({ id }) => id === openId)
  const openStatus = statuses?.find(({ disease }) => disease === openDisease)

  const list = (entries: VaccineStatus[], icon: LucideIcon, highlighted = false) => (
    <ul className="divide-y">
      {entries.map((status) => (
        <li key={status.disease}>
          <HealthRow
            icon={icon}
            title={diseaseName(status.disease)}
            details={describe(status, today)}
            highlighted={highlighted}
            onOpen={() => setOpenDisease(status.disease)}
          />
        </li>
      ))}
    </ul>
  )

  return (
    <>
      <PageHeader
        title="Impfpass"
        action={
          <Button
            variant="ghost"
            aria-label="Impfung eintragen"
            className="size-11"
            disabled={!health.data}
            onClick={() => setForm({ key: 0 })}
          >
            <Plus aria-hidden className="size-6" />
          </Button>
        }
      />
      {change.isError && <ErrorText>{CHANGE_ERROR}</ErrorText>}
      {!health.data ? (
        <QueryStatus queries={[health]} />
      ) : (
        <div className="grid gap-6">
          {statuses ? (
            sections.map(({ state, title, icon }) => {
              const entries = statuses.filter(
                (status) => status.state === state && !status.setting?.hidden,
              )
              if (entries.length === 0) return null
              return (
                <FactSection key={state} title={title} highlighted={state === 'due'}>
                  {list(entries, icon, state === 'due')}
                </FactSection>
              )
            })
          ) : (
            <HealthPersonHint>
              Trag im Profil dein Geburtsdatum ein, dann siehst du hier, welche Impfungen fehlen oder
              überfällig sind. Andere im Haushalt sehen das nicht.
            </HealthPersonHint>
          )}
          {hidden.length > 0 && <HiddenEntries>{list(hidden, Clock)}</HiddenEntries>}
          <FactSection title="Eingetragene Impfungen">
            {shots.length === 0 ? (
              <div className="grid justify-items-center gap-4 px-4 py-6 text-center">
                <p className="text-muted-foreground">
                  Übertrag die Impfungen aus deinem Impfpass, am besten die neueste zuerst.
                </p>
                <Button className="h-11 text-base" onClick={() => setForm({ key: 0 })}>
                  <Plus aria-hidden />
                  Impfung eintragen
                </Button>
              </div>
            ) : (
              <ul className="divide-y">
                {shots.map((shot) => (
                  <li key={shot.id}>
                    <HealthRow
                      icon={Syringe}
                      title={shot.diseases.map(diseaseName).join(', ')}
                      details={[
                        [formatLongDate(shot.date), shot.vaccine].filter(Boolean).join(', '),
                        [shot.batch && `Charge ${shot.batch}`, shot.practice]
                          .filter(Boolean)
                          .join(', '),
                      ]}
                      onOpen={() => setOpenId(shot.id)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </FactSection>
          <p className="text-sm text-muted-foreground">
            Empfehlungen der STIKO für Erwachsene, Stand {formatLongDate(VACCINES_UPDATED)}. Das ersetzt
            weder den echten Impfpass noch ärztliche Beratung: Für Schwangere, Reisen, manche Berufe und
            bei Krankheiten sind weitere Impfungen empfohlen.
          </p>
        </div>
      )}
      {form && (
        <VaccinationDialog
          key={form.key}
          initial={form.initial}
          today={today}
          onChange={change.mutate}
          onAddNext={(practice) => setForm({ key: form.key + 1, initial: { practice } })}
          onClose={() => setForm(undefined)}
        />
      )}
      {openShot && (
        <VaccinationDialog
          key={openShot.id}
          vaccination={openShot}
          today={today}
          onChange={change.mutate}
          onClose={() => setOpenId(undefined)}
        />
      )}
      {openStatus && (
        <VaccineDialog
          key={openStatus.disease}
          status={openStatus}
          onChange={change.mutate}
          onAdd={() => {
            setOpenDisease(undefined)
            setForm({ key: 0, initial: { date: today, diseases: [openStatus.disease] } })
          }}
          onClose={() => setOpenDisease(undefined)}
        />
      )}
    </>
  )
}
