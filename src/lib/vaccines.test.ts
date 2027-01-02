import { expect, it } from 'vitest'
import {
  type Vaccination,
  vaccineReminders,
  type VaccineSetting,
  vaccineStatuses,
} from './vaccines'

const TODAY = '2027-01-02'

const shot = (date: string, diseases: string[], next_date: string | null = null): Vaccination => ({
  id: `${date}-${diseases}`,
  date,
  diseases,
  next_date,
  vaccine: '',
  batch: '',
  practice: '',
  created_at: '2027-01-01T00:00:00Z',
})
const complete = (disease: string): VaccineSetting => ({ disease, complete: true, hidden: false })

const status = (
  disease: string,
  birthday: string,
  shots: Vaccination[] = [],
  settings: VaccineSetting[] = [],
  today = TODAY,
) => {
  const found = vaccineStatuses(birthday, shots, settings, today).find(
    (status) => status.disease === disease,
  )
  return found && [found.state, found.due]
}

it('repeats tetanus every ten years', () => {
  const check = (date: string) =>
    status('tetanus', '1990-01-01', [shot(date, ['tetanus'])], [complete('tetanus')])
  expect(check('2020-03-01')).toEqual(['protected', '2030-03-01'])
  expect(check('2015-03-01')).toEqual(['due', '2025-03-01'])
})

it('does not call something overdue that may just not be entered', () => {
  expect(status('tetanus', '1990-01-01')).toEqual(['missing', null])
  expect(status('tetanus', '1990-01-01', [], [complete('tetanus')])).toEqual(['missing', null])
  // The basic vaccinations are unknown.
  expect(status('tetanus', '1990-01-01', [shot('2020-03-01', ['tetanus'])])).toEqual([
    'missing',
    '2030-03-01',
  ])
})

it('counts a shot for every disease it protects from', () => {
  const shots = [shot('2020-03-01', ['tetanus', 'diphtheria', 'pertussis'])]
  expect(status('pertussis', '1990-01-01', shots)).toEqual(['protected', null])
  // As a child does not count.
  expect(status('pertussis', '2005-01-01', [shot('2010-03-01', ['pertussis'])])).toEqual([
    'missing',
    null,
  ])
})

it('only recommends measles to those born after 1970', () => {
  expect(status('measles', '1970-12-31')).toBeUndefined()
  expect(status('measles', '1971-01-01')).toEqual(['missing', null])
  expect(status('measles', '1990-01-01', [shot('1991-01-01', ['measles'])])).toEqual(['missing', null])
  expect(status('measles', '1990-01-01', [shot('2015-01-01', ['measles'])])).toEqual(['protected', null])
  expect(status('measles', '1990-01-01', [], [complete('measles')])).toEqual(['protected', null])
})

it('needs two shots against shingles', () => {
  const first = shot('2026-12-01', ['zoster'])
  expect(status('zoster', '1990-01-01')).toEqual(['later', '2050-01-01'])
  expect(status('zoster', '1960-01-01')).toEqual(['missing', null])
  expect(status('zoster', '1960-01-01', [first])).toEqual(['protected', '2027-02-01'])
  expect(status('zoster', '1960-01-01', [first, shot('2027-01-02', ['zoster'])])).toEqual([
    'protected',
    null,
  ])
})

it('repeats the flu shot every autumn', () => {
  const flu = (date: string, today: string) =>
    status('influenza', '1950-01-01', [shot(date, ['influenza'])], [], today)
  expect(flu('2026-10-20', TODAY)).toEqual(['protected', '2027-10-01'])
  expect(flu('2026-09-20', TODAY)).toEqual(['protected', '2027-10-01'])
  expect(flu('2027-01-02', TODAY)).toEqual(['protected', '2027-10-01'])
  expect(flu('2025-10-20', TODAY)).toEqual(['due', '2026-10-01'])
  // Too late for this season.
  expect(flu('2025-10-20', '2027-05-01')).toEqual(['protected', '2027-10-01'])
  expect(flu('2026-10-20', '2027-10-01')).toEqual(['due', '2027-10-01'])
  expect(status('influenza', '1950-01-01')).toEqual(['missing', '2026-10-01'])
  expect(status('influenza', '1990-06-01')).toEqual(['later', '2050-10-01'])
})

it('does not recommend a yearly shot earlier because of one at a younger age', () => {
  for (const date of ['2021-06-15', '2026-10-20'])
    expect(status('covid', '1990-06-01', [shot(date, ['covid'])])).toEqual(['later', '2065-10-01'])
  // Turned 75 after the last shot.
  expect(status('covid', '1951-11-01', [shot('2025-10-20', ['covid'])])).toEqual(['later', '2027-10-01'])
})

it('prefers a date that was set by hand, also for other vaccinations', () => {
  const shots = [shot('2024-05-01', ['tbe'], '2027-05-01'), shot('2020-01-01', ['tetanus'], '2026-01-01')]
  expect(status('tbe', '1990-01-01', shots)).toEqual(['protected', '2027-05-01'])
  expect(status('tetanus', '1990-01-01', shots)).toEqual(['due', '2026-01-01'])
  expect(status('rabies', '1990-01-01', [shot('2024-05-01', ['rabies'])])).toBeUndefined()
})

it('reminds of what is due in the future, except for hidden ones', () => {
  const shots = [shot('2024-05-01', ['tbe'], '2027-05-01'), shot('2010-01-01', ['tetanus'])]
  const hidden = { disease: 'zoster', complete: false, hidden: true }
  const reminders = vaccineReminders(vaccineStatuses('1990-06-01', shots, [hidden], TODAY), TODAY)
  expect(reminders.map(({ date, name }) => `${date} ${name}`)).toEqual([
    '2027-05-01 FSME',
    '2050-06-01 Pneumokokken',
    '2050-10-01 Grippe',
    '2065-06-01 RSV',
    '2065-10-01 COVID-19',
  ])
})
