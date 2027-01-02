import { expect, it } from 'vitest'
import {
  petDiseases,
  type PetVaccination,
  petVaccineProducts,
  petVaccineStatuses,
  shotsByDay,
} from './pet-vaccines'
import { searchVaccines } from './vaccine-products'

const shot = (
  id: string,
  date: string,
  diseases: string[],
  valid_until: string | null,
): PetVaccination => ({
  id,
  pet_id: 'bello',
  date,
  diseases,
  vaccine: '',
  batch: '',
  practice: '',
  valid_from: null,
  valid_until,
  remind_before: null,
  created_at: '2027-01-01T08:00:00Z',
})

const shots = [
  shot('a', '2024-03-06', ['distemper', 'parainfluenza'], '2027-03-06'),
  shot('b', '2026-04-13', ['parainfluenza'], '2027-04-13'),
  shot('c', '2026-04-13', ['leptospirosis'], '2026-12-31'),
  shot('d', '2020-01-01', ['bordetella'], null),
]

it('only counts the latest shot against each disease, the most urgent first', () => {
  const statuses = petVaccineStatuses(shots, '2027-01-02')
  expect(statuses.map(({ disease, last, isExpired }) => [disease, last.id, isExpired])).toEqual([
    ['leptospirosis', 'c', true],
    ['distemper', 'a', false],
    ['parainfluenza', 'b', false],
    ['bordetella', 'd', false],
  ])
})

it('is still valid on the last day', () => {
  expect(petVaccineStatuses([shots[0]], '2027-03-06')[0].isExpired).toBe(false)
  expect(petVaccineStatuses([shots[0]], '2027-03-07')[0].isExpired).toBe(true)
})

it('groups the shots by day', () => {
  expect(shotsByDay(shots).map(({ date, shots }) => [date, shots.length])).toEqual([
    ['2026-04-13', 2],
    ['2024-03-06', 1],
    ['2020-01-01', 1],
  ])
})

it('finds vaccines in any notation', () => {
  expect(searchVaccines('versican plus l4', petVaccineProducts('dog'))[0]).toEqual({
    name: 'Versican Plus L4',
    diseases: ['leptospirosis'],
  })
})

it.each(['dog', 'cat', 'rabbit'] as const)('only suggests known diseases for a %s', (species) => {
  const known = petDiseases(species)
  for (const { diseases } of petVaccineProducts(species)) expect(known).toEqual(expect.arrayContaining(diseases))
})
