// The checks that statutory health insurance pays for in Germany. Updated by hand, see
// docs/maintenance.md. Last compared with the sources on the day below.

import { addInterval } from '@/lib/dates'
import type { Row } from '@/lib/row'

export const CHECKS_UPDATED = '2027-01-02'

const GBA = 'https://www.g-ba.de/institution/themenschwerpunkte/frueherkennung/'
const CHECKUP = 'https://www.bundesgesundheitsministerium.de/checkup'
const DENTAL = 'https://www.verbraucherzentrale.de/node/10429'

export type ChecksFor = 'male' | 'female' | 'all'

export const checksForLabels: Record<ChecksFor, string> = {
  male: 'Männer',
  female: 'Frauen',
  all: 'Alle anzeigen',
}

/** Recommended from one birthday until the day before another. */
interface Stage {
  from: number
  until?: number
  /** Without an interval, once is enough. */
  months?: number
}

export interface HealthCheck {
  /** Stored in the database, so it must not change. */
  id: string
  name: string
  only?: 'male' | 'female'
  /** From young to old. */
  stages: Stage[]
  description: string
  /** Where the interval depends on how it was done. */
  methods?: { label: string; months: number }[]
  source: string
}

export const healthChecks: HealthCheck[] = [
  {
    id: 'checkup',
    name: 'Gesundheits-Check-up',
    stages: [{ from: 18, until: 35 }, { from: 35, months: 36 }],
    description:
      'Gespräch, Blutdruck, Impfstatus und je nach Alter Blut- und Urinwerte in der Hausarztpraxis. Ab 35 gehört einmalig ein Test auf Hepatitis B und C dazu.',
    source: CHECKUP,
  },
  {
    id: 'skin',
    name: 'Hautkrebs-Screening',
    stages: [{ from: 35, months: 24 }],
    description: 'Die Haut wird am ganzen Körper angesehen, in der Haut- oder Hausarztpraxis.',
    source: GBA,
  },
  {
    id: 'dental',
    name: 'Zahnvorsorge',
    stages: [{ from: 18, months: 12 }],
    description:
      'Kontrolle in der Zahnarztpraxis. Mit einem Stempel pro Jahr im Bonusheft zahlt die Kasse mehr für Zahnersatz.',
    source: DENTAL,
  },
  {
    id: 'colon',
    name: 'Darmkrebs-Früherkennung',
    stages: [{ from: 50, months: 24 }],
    description:
      'Zur Wahl stehen ein Stuhltest alle 2 Jahre oder höchstens zwei Darmspiegelungen im Abstand von 10 Jahren.',
    methods: [
      { label: 'Stuhltest, wieder in 2 Jahren', months: 24 },
      { label: 'Darmspiegelung, wieder in 10 Jahren', months: 120 },
    ],
    source: GBA,
  },
  {
    id: 'prostate',
    name: 'Prostatakrebs-Früherkennung',
    only: 'male',
    stages: [{ from: 45, months: 12 }],
    description:
      'Tastuntersuchung der Prostata, der Lymphknoten und der äußeren Geschlechtsorgane. Den PSA-Test zahlt die Kasse ohne Verdacht bisher nicht, sprich in der Praxis darüber.',
    source: GBA,
  },
  {
    id: 'aorta',
    name: 'Ultraschall der Bauchschlagader',
    only: 'male',
    stages: [{ from: 65 }],
    description: 'Einmalige Untersuchung auf eine Erweiterung der Bauchschlagader (Aneurysma).',
    source: GBA,
  },
  {
    id: 'chlamydia',
    name: 'Chlamydien-Test',
    only: 'female',
    stages: [{ from: 18, until: 25, months: 12 }],
    description: 'Urintest in der Frauenarztpraxis, für sexuell aktive Frauen bis 25, auch schon vor 18.',
    source: GBA,
  },
  {
    id: 'cervix',
    name: 'Gebärmutterhalskrebs-Früherkennung',
    only: 'female',
    stages: [{ from: 20, until: 35, months: 12 }, { from: 35, months: 36 }],
    description:
      'Abstrich vom Gebärmutterhals, ab 35 zusammen mit einem HPV-Test. Die Tastuntersuchung gibt es auch ab 35 jedes Jahr.',
    source: GBA,
  },
  {
    id: 'breast',
    name: 'Tastuntersuchung der Brust',
    only: 'female',
    stages: [{ from: 30, months: 12 }],
    description: 'In der Frauenarztpraxis, mit Anleitung zum Selbstabtasten.',
    source: GBA,
  },
  {
    id: 'mammography',
    name: 'Mammographie-Screening',
    only: 'female',
    stages: [{ from: 50, until: 76, months: 24 }],
    description:
      'Röntgenuntersuchung der Brust. Die Einladung kommt per Post, ab 70 meldet man sich selbst an.',
    source: GBA,
  },
]

export type CheckRecord = Omit<Row<'health_checks'>, 'id' | 'user_id'>

export interface CheckEntry {
  check: HealthCheck
  record?: CheckRecord
  /** When it is due next, null if it is not needed again. */
  due: string | null
  /** The part of the recommendation that counts on that day, or counted the last time. */
  stage: Stage
}

const birthdayAt = (birthday: string, age: number) => addInterval(birthday, age, 'year')

/** Undefined for those who are too old for it and have never done it. */
function checkEntry(
  check: HealthCheck,
  birthday: string,
  today: string,
  record?: CheckRecord,
): CheckEntry | undefined {
  const starts = (stage: Stage) => birthdayAt(birthday, stage.from)
  const isOver = (stage: Stage, date: string) =>
    stage.until !== undefined && birthdayAt(birthday, stage.until) <= date
  const last = record?.last_date
  if (!last) {
    const stage = check.stages.find((stage) => !isOver(stage, today))
    return stage && { check, record, due: starts(stage), stage }
  }

  const known = check.stages.findLast((stage) => starts(stage) <= last) ?? check.stages[0]
  const months = record.interval_months ?? known.months
  const next = check.stages[check.stages.indexOf(known) + 1]
  if (!months) return { check, record, due: next ? starts(next) : null, stage: next ?? known }
  const repeated = addInterval(last, months, 'month')
  // For those who were early, the recommendation still starts with the birthday.
  const due = repeated < starts(known) ? starts(known) : repeated
  const stage = check.stages.findLast((stage) => starts(stage) <= due) ?? known
  return { check, record, due: isOver(stage, due) || isOver(stage, today) ? null : due, stage }
}

export interface CheckGroups {
  due: CheckEntry[]
  later: CheckEntry[]
  done: CheckEntry[]
  hidden: CheckEntry[]
}

const byDue = (a: CheckEntry, b: CheckEntry) =>
  (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.check.name.localeCompare(b.check.name, 'de')

/** What is recommended now, later, and not again for a while. */
export function groupChecks(
  birthday: string,
  checksFor: ChecksFor,
  records: CheckRecord[],
  today: string,
): CheckGroups {
  const groups: CheckGroups = { due: [], later: [], done: [], hidden: [] }
  for (const check of healthChecks) {
    if (check.only && checksFor !== 'all' && check.only !== checksFor) continue
    const record = records.find(({ check_id }) => check_id === check.id)
    const entry = checkEntry(check, birthday, today, record)
    if (!entry) continue
    if (record?.hidden) groups.hidden.push(entry)
    else if (entry.due && entry.due <= today) groups.due.push(entry)
    else if (record?.last_date) groups.done.push(entry)
    else groups.later.push(entry)
  }
  for (const entries of Object.values(groups)) entries.sort(byDue)
  return groups
}

/** The days to send a reminder on. What is already due gets none. */
export function checkReminders({ later, done }: CheckGroups, today: string): string[] {
  const dates = [...later, ...done].flatMap(({ due }) => (due && due >= today ? [due] : []))
  return [...new Set(dates)].sort()
}

/** "alle 2 Jahre", "jedes Jahr", "alle 6 Monate" or "einmalig". */
export function formatInterval(months: number | null | undefined): string {
  if (!months) return 'einmalig'
  if (months === 12) return 'jedes Jahr'
  return months % 12 === 0 ? `alle ${months / 12} Jahre` : `alle ${months} Monate`
}
