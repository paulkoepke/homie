// What the STIKO recommends to all adults in Germany. Updated by hand, see docs/maintenance.md.
// Recommendations that depend on a job, travels, pregnancy or illnesses are left out.

import { addInterval, latestFirst } from '@/lib/dates'
import type { Row } from '@/lib/row'

export const VACCINES_UPDATED = '2027-01-02'
export const VACCINES_SOURCE = 'https://www.rki.de/impfkalender'

/** The keys are stored in the database, so they must not change. */
export const diseaseLabels = {
  tetanus: 'Tetanus',
  diphtheria: 'Diphtherie',
  pertussis: 'Keuchhusten',
  polio: 'Polio',
  measles: 'Masern',
  mumps: 'Mumps',
  rubella: 'Röteln',
  varicella: 'Windpocken',
  influenza: 'Grippe',
  covid: 'COVID-19',
  tbe: 'FSME',
  'hepatitis-a': 'Hepatitis A',
  'hepatitis-b': 'Hepatitis B',
  hpv: 'HPV',
  'meningococcal-acwy': 'Meningokokken ACWY',
  'meningococcal-b': 'Meningokokken B',
  'meningococcal-c': 'Meningokokken C',
  hib: 'Hib',
  pneumococcal: 'Pneumokokken',
  zoster: 'Gürtelrose',
  rsv: 'RSV',
  rabies: 'Tollwut',
  typhoid: 'Typhus',
  'yellow-fever': 'Gelbfieber',
  'japanese-encephalitis': 'Japanische Enzephalitis',
  other: 'Sonstige',
}

export type Disease = keyof typeof diseaseLabels

export const diseases = Object.keys(diseaseLabels) as Disease[]

export const diseaseName = (disease: string) => diseaseLabels[disease as Disease] ?? disease

/** Shots that protect from several diseases, for filling in the form. */
export const combinations: { label: string; diseases: Disease[] }[] = [
  { label: 'Tetanus, Diphtherie', diseases: ['tetanus', 'diphtheria'] },
  { label: '+ Keuchhusten', diseases: ['tetanus', 'diphtheria', 'pertussis'] },
  { label: '+ Keuchhusten, Polio', diseases: ['tetanus', 'diphtheria', 'pertussis', 'polio'] },
  { label: 'Masern, Mumps, Röteln', diseases: ['measles', 'mumps', 'rubella'] },
  { label: 'Hepatitis A und B', diseases: ['hepatitis-a', 'hepatitis-b'] },
]

export type Vaccination = Omit<Row<'vaccinations'>, 'user_id'>
export type VaccineSetting = Omit<Row<'vaccine_settings'>, 'id' | 'user_id'>

interface Rule {
  disease: Disease
  /** The age it is recommended from. */
  from: number
  /** Only for those born on this day or later. */
  bornFrom?: string
  /** How many entries make it complete, unless the person confirms it. */
  doses: number
  /** Entries from this age on are enough on their own. */
  adultDoses?: number
  /** When the next dose is due until there are enough. Without it, they count as missing. */
  doseMonths?: number
  boosterMonths?: number
  /** Every autumn. */
  yearly?: boolean
  /** What can be confirmed instead of adding every single shot. */
  confirm?: string
  description: string
}

const BASICS = 'Grundimmunisierung vollständig'

export const vaccineRules: Rule[] = [
  {
    disease: 'tetanus',
    from: 18,
    doses: 3,
    boosterMonths: 120,
    confirm: BASICS,
    description: 'Drei Impfungen als Grundlage, danach alle 10 Jahre eine Auffrischung.',
  },
  {
    disease: 'diphtheria',
    from: 18,
    doses: 3,
    boosterMonths: 120,
    confirm: BASICS,
    description: 'Drei Impfungen als Grundlage, danach alle 10 Jahre, zusammen mit Tetanus.',
  },
  {
    disease: 'pertussis',
    from: 18,
    doses: Infinity,
    adultDoses: 1,
    description: 'Erwachsene einmal, zusammen mit der nächsten Auffrischung gegen Tetanus und Diphtherie.',
  },
  {
    disease: 'polio',
    from: 18,
    doses: 4,
    confirm: 'Grundimmunisierung und eine Auffrischung bekommen',
    description: 'Grundimmunisierung und eine Auffrischung, meist als Kind. Danach ist keine weitere nötig.',
  },
  {
    disease: 'measles',
    from: 18,
    bornFrom: '1971-01-01',
    doses: 2,
    adultDoses: 1,
    confirm: 'Zwei Impfungen in der Kindheit bekommen',
    description:
      'Für alle, die nach 1970 geboren sind: eine Impfung gegen Masern, Mumps und Röteln, wenn man als Kind keine oder nur eine bekommen hat oder es nicht weiß.',
  },
  {
    disease: 'pneumococcal',
    from: 60,
    doses: Infinity,
    adultDoses: 1,
    description:
      'Einmal ab 60. Wer früher einen anderen Impfstoff bekommen hat (PPSV23), wartet danach 6 Jahre.',
  },
  {
    disease: 'zoster',
    from: 60,
    doses: 2,
    doseMonths: 2,
    description: 'Zwei Impfungen ab 60, im Abstand von 2 bis 6 Monaten.',
  },
  {
    disease: 'influenza',
    from: 60,
    doses: 1,
    yearly: true,
    description: 'Ab 60 jedes Jahr im Herbst.',
  },
  {
    disease: 'covid',
    from: 75,
    doses: 1,
    yearly: true,
    description: 'Ab 75 jedes Jahr im Spätsommer oder Herbst.',
  },
  {
    disease: 'rsv',
    from: 75,
    doses: 1,
    description: 'Einmal ab 75, am besten im Spätsommer oder Herbst.',
  },
]

/**
 * - due: has been vaccinated before, and the next one is due
 * - missing: recommended, but there are not enough entries, maybe just not added yet
 * - later: recommended at a higher age
 */
export type VaccineState = 'due' | 'missing' | 'protected' | 'later'

export interface VaccineStatus {
  disease: string
  rule?: Rule
  setting?: VaccineSetting
  state: VaccineState
  /** When the next one is due, null if none is needed or nothing is known. */
  due: string | null
  /** How many entries there are. */
  count: number
  last?: Vaccination
}

const SEASON_START = '-10-01'

/** The first start of a season on that day or later. */
function seasonFrom(date: string): string {
  const start = date.slice(0, 4) + SEASON_START
  return start >= date ? start : addInterval(start, 1, 'year')
}

/** When the yearly shot is due. In spring and summer, a missed one waits for the next season. */
function yearlyDue(from: string, last: string | undefined, today: string): string {
  // Shots are available from September.
  const afterLast = last && (last.slice(5) >= '09-01' ? addInterval(last, 2, 'month') : last)
  // A shot before the recommended age does not make the next one due any earlier.
  const earliest = seasonFrom(afterLast && afterLast > from ? afterLast : from)
  if (earliest > today) return earliest
  const next = seasonFrom(today)
  const isSeason = today.slice(5) >= '10-01' || today.slice(5) < '04-01'
  return isSeason && today < next ? addInterval(next, -1, 'year') : next
}

function ruleStatus(
  rule: Rule,
  birthday: string,
  shots: Vaccination[],
  today: string,
  setting?: VaccineSetting,
): VaccineStatus | undefined {
  if (rule.bornFrom && birthday < rule.bornFrom) return undefined
  const { disease } = rule
  const from = addInterval(birthday, rule.from, 'year')
  const adult = addInterval(birthday, 18, 'year')
  const last = shots.at(0)
  const base = { disease, rule, setting, count: shots.length, last }
  const as = (state: VaccineState, due: string | null = null) => ({ ...base, state, due })
  const dated = (due: string) => as(due <= today ? 'due' : 'protected', due)

  if (last?.next_date) return dated(last.next_date)
  if (rule.yearly) {
    const due = yearlyDue(from, last?.date, today)
    if (from > today) return as('later', due)
    if (last && (due <= today || last.date >= from)) return dated(due)
    return as(due <= today ? 'missing' : 'later', due)
  }
  const adultShots = shots.filter(({ date }) => date >= adult).length
  const isComplete =
    setting?.complete || shots.length >= rule.doses || adultShots >= (rule.adultDoses ?? Infinity)
  if (rule.boosterMonths && last) {
    const due = addInterval(last.date, rule.boosterMonths, 'month')
    return due <= today || isComplete ? dated(due) : as('missing', due)
  }
  if (isComplete && !rule.boosterMonths) return as('protected')
  if (rule.doseMonths && last) return dated(addInterval(last.date, rule.doseMonths, 'month'))
  return from > today ? as('later', from) : as('missing')
}

const states: VaccineState[] = ['due', 'missing', 'protected', 'later']

/** One status for every recommended vaccination and every other one with a date for the next. */
export function vaccineStatuses(
  birthday: string,
  vaccinations: Vaccination[],
  settings: VaccineSetting[],
  today: string,
): VaccineStatus[] {
  const shotsFor = (disease: string) =>
    latestFirst(vaccinations.filter((shot) => shot.diseases.includes(disease)))
  const settingFor = (disease: string) => settings.find((setting) => setting.disease === disease)
  const recommended = vaccineRules.flatMap(
    (rule) =>
      ruleStatus(rule, birthday, shotsFor(rule.disease), today, settingFor(rule.disease)) ?? [],
  )
  const others = [...new Set(vaccinations.flatMap(({ diseases }) => diseases))]
    .filter((disease) => !recommended.some((status) => status.disease === disease))
    .flatMap((disease): VaccineStatus[] => {
      const shots = shotsFor(disease)
      const last = shots[0]
      const due = last.next_date
      if (!due) return []
      const state = due <= today ? 'due' : 'protected'
      return [{ disease, setting: settingFor(disease), state, due, count: shots.length, last }]
    })
  return [...recommended, ...others].sort(
    (a, b) =>
      states.indexOf(a.state) - states.indexOf(b.state) ||
      (a.due ?? '9999').localeCompare(b.due ?? '9999') ||
      diseaseName(a.disease).localeCompare(diseaseName(b.disease), 'de'),
  )
}

/** What to send reminders for, and when. What is already due gets none. */
export const vaccineReminders = (statuses: VaccineStatus[], today: string) =>
  statuses
    .flatMap(({ disease, due, setting }) =>
      due && due >= today && !setting?.hidden ? [{ date: due, name: diseaseName(disease) }] : [],
    )
    .sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name, 'de'))
