import type { AgendaEntry } from '@/lib/agenda'
import { type Contact, fullName } from '@/lib/contact'
import { formatDate, formatLongDate, isDateString } from '@/lib/dates'
import type { Pet } from '@/lib/pet'

/** The next time the birthday comes around, today included. */
export function nextBirthday(birthday: string, today: string): string {
  const year = Number(today.slice(0, 4))
  const date = birthdayIn(year, birthday)
  return date >= today ? date : birthdayIn(year + 1, birthday)
}

function birthdayIn(year: number, birthday: string): string {
  const date = `${year}${birthday.slice(4)}`
  // February 29, moved in the same way by private.send_due_reminders().
  return isDateString(date) ? date : `${year}-02-28`
}

/** "wird 30", or nothing without a known year. */
function nextAge(birthday: string, yearKnown: boolean, today: string): string {
  if (!yearKnown) return ''
  const age = Number(nextBirthday(birthday, today).slice(0, 4)) - Number(birthday.slice(0, 4))
  return age > 0 ? `wird ${age}` : ''
}

/** The next birthday of every contact and pet, to be shown among the appointments. */
export function birthdayEntries(contacts: Contact[], pets: Pet[], today: string): AgendaEntry[] {
  const entry = (
    id: string,
    name: string,
    birthday: string | null,
    yearKnown: boolean,
    url: string,
  ): AgendaEntry[] =>
    birthday
      ? [
          {
            id,
            title: `${name} hat Geburtstag`,
            date: nextBirthday(birthday, today),
            time: null,
            note: nextAge(birthday, yearKnown, today),
            category: 'birthday',
            url,
          },
        ]
      : []
  return [
    ...contacts.flatMap((contact) =>
      entry(
        contact.id,
        fullName(contact),
        contact.birthday,
        contact.birth_year_known,
        `/contacts/${contact.id}`,
      ),
    ),
    ...pets.flatMap(({ id, name, birthday }) => entry(id, name, birthday, true, '/pet')),
  ]
}

/** "4. Januar 1990, wird 37", or "4. Januar" without a known year. */
export function formatBirthday(contact: Contact, today: string): string {
  const { birthday, birth_year_known } = contact
  if (!birthday) return ''
  if (!birth_year_known) return formatDate(birthday, { day: 'numeric', month: 'long' })
  return [formatLongDate(birthday), nextAge(birthday, birth_year_known, today)].filter(Boolean).join(', ')
}
