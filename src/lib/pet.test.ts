import { expect, it } from 'vitest'
import { latestFirst } from './dates'
import type { PetVaccination } from './pet-vaccines'
import {
  applyPetChange,
  formatAge,
  formatChipNumber,
  formatDue,
  parseChipNumber,
  type Pet,
  type PetTreatment,
  type PetWeight,
  sortTreatments,
  petEntries,
} from './pet'

const weight = (id: string, date: string, hour = 8): PetWeight => ({
  id,
  pet_id: 'bello',
  date,
  kilograms: 4.2,
  created_at: `2027-01-01T0${hour}:00:00Z`,
})

const treatment = (id: string, due_date: string | null): PetTreatment => ({
  id,
  pet_id: 'bello',
  name: 'Wurmkur',
  last_date: '2026-10-04',
  due_date,
  remind_before: null,
  created_at: '2027-01-01T08:00:00Z',
})

const shot = (
  id: string,
  date: string,
  diseases: string[],
  valid_until: string | null = null,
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

it.each([
  ['2027-01-03', 'Überfällig seit 3. Januar 2027'],
  ['2027-01-04', 'Heute fällig'],
  ['2027-01-05', 'Fällig am 5. Januar 2027'],
])('formats a treatment due on %s', (dueDate, text) => {
  expect(formatDue(dueDate, '2027-01-04')).toBe(text)
})

it('puts the treatment due first at the top, without a due date last', () => {
  const treatments = [treatment('a', null), treatment('b', '2027-03-01'), treatment('c', '2027-02-01')]
  expect(sortTreatments(treatments).map(({ id }) => id)).toEqual(['c', 'b', 'a'])
})

it('lists treatments among the appointments, overdue ones today', () => {
  const pet: Pet = {
    id: 'bello',
    name: 'Bello',
    species: null,
    birthday: null,
    chip_number: '',
    chip_date: null,
    chip_location: '',
    passport_number: '',
    vet_id: null,
    image_path: null,
    image_position: 50,
    created_at: '2027-01-01T08:00:00Z',
    pet_weights: [],
    pet_treatments: [treatment('a', '2027-02-01'), treatment('b', '2027-01-03'), treatment('c', null)],
  }
  expect(petEntries([pet], '2027-01-04')).toMatchObject([
    { id: 'a', title: 'Wurmkur für Bello', date: '2027-02-01', note: '', url: '/pet' },
    { id: 'b', date: '2027-01-04', note: 'Überfällig seit 3. Januar 2027' },
  ])
})

it.each([
  ['2027-01-04', 'Unter 1 Monat'],
  ['2026-12-05', 'Unter 1 Monat'],
  ['2026-12-04', '1 Monat'],
  ['2026-01-05', '11 Monate'],
  ['2026-01-04', '1 Jahr'],
  ['2023-09-01', '3 Jahre und 4 Monate'],
  ['2024-12-01', '2 Jahre und 1 Monat'],
])('formats the age of someone born on %s', (birthday, age) => {
  expect(formatAge(birthday, '2027-01-04')).toBe(age)
})

it.each([
  ['276 0981 0234 5678', '276098102345678'],
  ['', ''],
  ['27609810234567', undefined],
  ['27609810234567a', undefined],
])('reads the chip number %j', (text, digits) => {
  expect(parseChipNumber(text)).toBe(digits)
})

it('groups the chip number', () => {
  expect(formatChipNumber('276098102345678')).toBe('276 0981 0234 5678')
  expect(formatChipNumber('')).toBe('')
})

it('lists the end of the latest vaccinations, one entry for each day', () => {
  const pet = {
    id: 'bello',
    name: 'Bello',
    pet_weights: [],
    pet_vaccinations: [
      shot('old', '2025-04-17', ['leptospirosis', 'parainfluenza'], '2026-04-17'),
      shot('l', '2026-04-13', ['leptospirosis'], '2027-04-13'),
      shot('p', '2026-04-13', ['parainfluenza'], '2027-04-13'),
      shot('r', '2023-01-01', ['rabies'], '2026-01-01'),
      shot('b', '2026-01-01', ['bordetella']),
    ],
  } as unknown as Pet
  expect(petEntries([pet], '2027-01-04')).toMatchObject([
    { id: 'r', date: '2027-01-04', note: 'Tollwut, abgelaufen am 1. Januar 2026' },
    { id: 'l', title: 'Impfung für Bello', date: '2027-04-13', note: 'Leptospirose, Parainfluenza' },
  ])
})

it('puts the latest weight first, by entry on the same day', () => {
  const weights = [weight('b', '2027-01-04', 8), weight('a', '2027-01-01'), weight('c', '2027-01-04', 9)]
  expect(latestFirst(weights).map(({ id }) => id)).toEqual(['c', 'b', 'a'])
})

it('gives the same result when a change is applied twice', () => {
  const row = { id: 'bello', name: 'Bello', species: null, birthday: null, chip_number: '', chip_date: null, chip_location: '', passport_number: '', vet_id: null, image_position: 50, created_at: '2027-01-01T08:00:00Z' }
  const pets: Pet[] = [{ ...row, image_path: null, pet_weights: [weight('a', '2027-01-01')], pet_treatments: [treatment('t', null)], pet_vaccinations: [shot('v', '2026-04-13', ['rabies'])] }]
  for (const change of [
    { type: 'save', pet: { ...row, birthday: '2023-09-01' } },
    { type: 'save', pet: { ...row, id: 'new' } },
    { type: 'delete', id: 'bello' },
    { type: 'add-weight', weight: weight('b', '2027-01-04') },
    { type: 'delete-weight', id: 'a' },
    { type: 'save-treatment', treatment: treatment('t', '2027-01-05') },
    { type: 'save-treatment', treatment: treatment('u', null) },
    { type: 'delete-treatment', id: 't' },
    { type: 'save-vaccination', vaccination: shot('w', '2026-04-13', ['leptospirosis']) },
    { type: 'delete-vaccination', id: 'v' },
  ] as const) {
    const once = applyPetChange(pets, change)
    expect(once).not.toEqual(pets)
    expect(applyPetChange(once, change)).toEqual(once)
  }
})

it('keeps the weights, the treatments, the vaccinations and the photo when the pet is changed', () => {
  const row = { id: 'bello', name: 'Bello', species: null, birthday: null, chip_number: '', chip_date: null, chip_location: '', passport_number: '', vet_id: null, image_position: 50, created_at: '2027-01-01T08:00:00Z' }
  const kept = { image_path: 'a.jpg', pet_weights: [weight('a', '2027-01-01')], pet_treatments: [treatment('t', null)], pet_vaccinations: [shot('v', '2026-04-13', ['rabies'])] }
  expect(
    applyPetChange([{ ...row, ...kept }], { type: 'save', pet: { ...row, name: 'Mia' } }),
  ).toEqual([{ ...row, name: 'Mia', ...kept }])
})
