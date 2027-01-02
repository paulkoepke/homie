import { expect, it } from 'vitest'
import { birthdayEntries, formatBirthday, nextBirthday } from '@/lib/birthdays'
import type { Contact } from '@/lib/contact'
import type { Pet } from '@/lib/pet'

const anna: Contact = {
  id: 'anna',
  first_name: 'Anna',
  last_name: 'Schmidt',
  phone: '',
  email: '',
  street: '',
  house_number: '',
  postal_code: '',
  city: '',
  note: '',
  birthday: '1990-01-04',
  birth_year_known: true,
  birthday_remind_before: null,
  created_at: '2027-01-01T00:00:00Z',
}

const bello: Pet = {
  id: 'bello',
  name: 'Bello',
  species: null,
  birthday: '2023-09-01',
  chip_number: '',
  chip_date: null,
  chip_location: '',
  passport_number: '',
  vet_id: null,
  image_path: null,
  image_position: 50,
  created_at: '2027-01-01T00:00:00Z',
  pet_weights: [],
  pet_treatments: [],
}

it.each([
  ['1990-01-04', '2027-01-04', '2027-01-04'],
  ['1990-01-04', '2027-01-05', '2028-01-04'],
  ['1992-02-29', '2027-01-04', '2027-02-28'],
  ['1992-02-29', '2027-03-01', '2028-02-29'],
])('finds the next birthday of someone born on %s after %s', (birthday, today, next) => {
  expect(nextBirthday(birthday, today)).toBe(next)
})

it('lists birthdays with the age, if it is known', () => {
  const entries = birthdayEntries(
    [anna, { ...anna, birth_year_known: false }, { ...anna, birthday: null }],
    [bello, { ...bello, birthday: null }],
    '2026-12-28',
  )
  expect(entries).toMatchObject([
    { id: 'anna', title: 'Anna Schmidt hat Geburtstag', date: '2027-01-04', note: 'wird 37', url: '/contacts/anna' },
    { note: '' },
    { id: 'bello', title: 'Bello hat Geburtstag', date: '2027-09-01', note: 'wird 4', url: '/pet' },
  ])
})

it('formats a birthday', () => {
  expect(formatBirthday(anna, '2026-12-28')).toBe('4. Januar 1990, wird 37')
  expect(formatBirthday({ ...anna, birth_year_known: false }, '2026-12-28')).toBe('4. Januar')
})
