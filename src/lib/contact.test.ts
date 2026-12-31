import { describe, expect, it } from 'vitest'
import {
  applyContactChange,
  type Contact,
  contactSections,
  initials,
  phoneUrl,
  searchContacts,
} from '@/lib/contact'

const contact = (values: Partial<Contact>): Contact => ({
  id: values.first_name ?? values.last_name ?? 'x',
  first_name: '',
  last_name: '',
  phone: '',
  email: '',
  street: '',
  house_number: '',
  postal_code: '',
  city: '',
  note: '',
  birthday: null,
  birth_year_known: true,
  birthday_remind_before: null,
  created_at: '2027-01-01T00:00:00Z',
  ...values,
})

const anna = contact({ first_name: 'Anna', last_name: 'Schmidt', phone: '+49 (0)171 234-56' })
const oemer = contact({ first_name: 'Ömer', email: 'oemer@example.com' })
const vet = contact({ last_name: 'Tierarzt Müller', street: 'Hauptstr.', city: 'Berlin' })
const all = [vet, oemer, anna]

describe('applyContactChange', () => {
  it('adds, replaces and deletes', () => {
    expect(applyContactChange([vet], { type: 'save', contact: anna })).toEqual([vet, anna])
    const changed = { ...anna, phone: '1' }
    expect(applyContactChange([anna, vet], { type: 'save', contact: changed })).toEqual([vet, changed])
    expect(applyContactChange(all, { type: 'delete', id: anna.id })).toEqual([vet, oemer])
  })
})

describe('initials', () => {
  it('uses both names, or the first two words of a single one', () => {
    expect(initials(anna)).toBe('AS')
    expect(initials(oemer)).toBe('Ö')
    expect(initials(vet)).toBe('TM')
    expect(initials({ first_name: 'Anna Lena', last_name: 'von Berg' })).toBe('AV')
  })
})

describe('contactSections', () => {
  it('sorts by last name, or the first name without one, and groups by letter', () => {
    const sections = contactSections([
      ...all,
      contact({ first_name: '1&1' }),
      contact({ first_name: 'Olaf' }),
      contact({ first_name: 'Zoe', last_name: 'Schmid' }),
      contact({ first_name: 'Adam', last_name: 'Schmidt' }),
    ])
    expect(sections.map(({ letter, contacts }) => [letter, contacts.map(({ id }) => id)])).toEqual([
      ['#', ['1&1']],
      ['O', ['Olaf', 'Ömer']],
      ['S', ['Zoe', 'Adam', 'Anna']],
      ['T', ['Tierarzt Müller']],
    ])
  })
})

describe('searchContacts', () => {
  it.each([
    ['', all],
    ['schmidt an', [anna]],
    ['MÜLLER', [vet]],
    ['berlin', [vet]],
    ['oemer@', [oemer]],
    ['0171 23456', [anna]],
    ['+4917123', [anna]],
    ['nobody', []],
  ])('finds "%s"', (search, expected) => {
    expect(searchContacts(all, search)).toEqual(expected)
  })
})

describe('links', () => {
  it('dials only what belongs to the number', () => {
    expect(phoneUrl('+49 (0)171 234-56')).toBe('tel:+4917123456')
    expect(phoneUrl('(030) 12 34')).toBe('tel:0301234')
  })
})
