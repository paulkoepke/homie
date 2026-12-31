import { formatAddress } from '@/lib/address'
import type { Row } from '@/lib/row'
import { normalize } from '@/lib/search'

export type Contact = Row<'contacts'>

type Named = Pick<Contact, 'first_name' | 'last_name'>

/** A change to the contacts that can be stored and sent later. */
export type ContactChange = { type: 'save'; contact: Contact } | { type: 'delete'; id: string }

/** Applying a change twice gives the same result as applying it once. */
export function applyContactChange(contacts: Contact[], change: ContactChange): Contact[] {
  switch (change.type) {
    case 'save':
      return [...contacts.filter(({ id }) => id !== change.contact.id), change.contact]
    case 'delete':
      return contacts.filter(({ id }) => id !== change.id)
  }
}

export const fullName = ({ first_name, last_name }: Named) => `${first_name} ${last_name}`.trim()

const firstLetter = (text: string) => [...text][0]?.toLocaleUpperCase('de') ?? ''

/** "Anna Schmidt" becomes "AS". Companies in a single field use their first two words. */
export function initials({ first_name, last_name }: Named): string {
  const first = first_name.trim()
  const last = last_name.trim()
  const words = first && last ? [first, last] : (first || last).split(/\s+/).slice(0, 2)
  return words.map(firstLetter).join('')
}

/** A number below the given count that stays the same for an id. */
export function colorIndex(id: string, count: number): number {
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return hash % count
}

/** Last name first. Contacts without one are sorted by their first name. */
const sortName = ({ first_name, last_name }: Named) => `${last_name} ${first_name}`.trim()

/** Umlauts belong to their base letter, everything but letters to "#". */
function sectionLetter(contact: Contact): string {
  const letter = firstLetter(sortName(contact).normalize('NFD'))
  return /^\p{L}/u.test(letter) ? letter : '#'
}

/** Sorted by last name and grouped by the first letter. */
export function contactSections(contacts: Contact[]): { letter: string; contacts: Contact[] }[] {
  const sections = new Map<string, Contact[]>()
  const sorted = contacts.toSorted((a, b) => sortName(a).localeCompare(sortName(b), 'de'))
  for (const contact of sorted) {
    const letter = sectionLetter(contact)
    sections.set(letter, [...(sections.get(letter) ?? []), contact])
  }
  return [...sections].map(([letter, contacts]) => ({ letter, contacts }))
}

/** Only the digits, with "+49 171", "0049 171" and "+49 (0)171" all as "0171". */
const phoneDigits = (phone: string) =>
  phone
    .replace(/\(0\)/, '')
    .replace(/[^\d+]/g, '')
    .replace(/^(\+|00)49/, '0')

/** Contacts that contain every word of the search text, or the phone number in any notation. */
export function searchContacts(contacts: Contact[], search: string): Contact[] {
  const words = normalize(search).split(/\s+/)
  const digits = /^[\d\s+()/-]+$/.test(search) ? phoneDigits(search) : ''
  return contacts.filter((contact) => {
    const { phone, email, note } = contact
    const text = normalize([fullName(contact), phone, email, formatAddress(contact), note].join(' '))
    return (
      words.every((word) => text.includes(word)) ||
      (digits !== '' && phoneDigits(phone).includes(digits))
    )
  })
}

/** The "(0)" in "+49 (0)171" must not be dialed. */
export const phoneUrl = (phone: string) =>
  `tel:${(phone.trim().startsWith('+') ? phone.replace('(0)', '') : phone).replace(/[^\d+*]/g, '')}`
