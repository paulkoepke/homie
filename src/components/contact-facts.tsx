import type { ReactNode } from 'react'
import { type FactList, Facts } from '@/components/fact-section'
import { formatAddress, mapsUrl } from '@/lib/address'
import { formatBirthday } from '@/lib/birthdays'
import { type Contact, phoneUrl } from '@/lib/contact'

/** What is known about a contact, with links to call, write and find the way. */
export function ContactFacts({ contact, today }: { contact: Contact; today: string }) {
  const facts = contactFacts(contact, today)
  return facts.some(([, value]) => value) ? (
    <Facts facts={facts} />
  ) : (
    <p className="px-4 py-3 text-muted-foreground">Noch nichts eingetragen.</p>
  )
}

const contactFacts = (contact: Contact, today: string): FactList => {
  const { phone, email, note } = contact
  const address = formatAddress(contact)
  return [
    ['Telefon', phone && <FactLink href={phoneUrl(phone)}>{phone}</FactLink>],
    ['E-Mail', email && <FactLink href={`mailto:${email}`}>{email}</FactLink>],
    [
      'Adresse',
      address && (
        <FactLink href={mapsUrl(contact)} target="_blank">
          {address}
        </FactLink>
      ),
    ],
    ['Geburtstag', formatBirthday(contact, today)],
    ['Notiz', note],
  ]
}

interface FactLinkProps {
  href: string
  target?: string
  children: ReactNode
}

function FactLink({ href, target, children }: FactLinkProps) {
  return (
    <a href={href} target={target} rel="noreferrer" className="text-primary underline">
      {children}
    </a>
  )
}
