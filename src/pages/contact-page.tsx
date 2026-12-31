import { useQuery } from '@tanstack/react-query'
import { type ReactNode, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ContactAvatar } from '@/components/contact-avatar'
import { ContactDialog } from '@/components/contact-dialog'
import { DeleteButton } from '@/components/delete-button'
import { ErrorText } from '@/components/error-text'
import { type FactList, Facts, FactSection } from '@/components/fact-section'
import { PageHeader } from '@/components/page-header'
import { QueryStatus } from '@/components/query-status'
import { Button } from '@/components/ui/button'
import { useToday } from '@/hooks/use-today'
import { formatAddress, mapsUrl } from '@/lib/address'
import { formatBirthday } from '@/lib/birthdays'
import { type Contact, fullName, phoneUrl } from '@/lib/contact'
import { contactsQuery, useChangeContacts } from '@/lib/contacts'
import { CHANGE_ERROR } from '@/lib/messages'

export function ContactPage() {
  const { id } = useParams()
  const contacts = useQuery(contactsQuery)
  const change = useChangeContacts()
  const today = useToday()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)

  const contact = contacts.data?.find((contact) => contact.id === id)
  if (!contact) {
    return (
      <>
        <PageHeader title="Kontakt" backTo="/contacts" />
        {contacts.data ? (
          <p className="text-muted-foreground">Diesen Kontakt gibt es nicht mehr.</p>
        ) : (
          <QueryStatus queries={[contacts]} />
        )}
      </>
    )
  }

  const facts = contactFacts(contact, today)
  return (
    <>
      <PageHeader title="Kontakt" backTo="/contacts" />
      {change.isError && <ErrorText>{CHANGE_ERROR}</ErrorText>}
      <div className="mb-4 flex flex-col items-center gap-3 text-center">
        <ContactAvatar contact={contact} className="size-20 text-2xl" />
        <h2 className="max-w-full font-heading text-xl font-medium break-words">
          {fullName(contact)}
        </h2>
      </div>
      <FactSection
        title="Angaben"
        action={
          <Button variant="ghost" className="h-10" onClick={() => setEditing(true)}>
            Ändern
          </Button>
        }
      >
        {facts.some(([, value]) => value) ? (
          <Facts facts={facts} />
        ) : (
          <p className="px-4 py-3 text-muted-foreground">Noch nichts eingetragen.</p>
        )}
      </FactSection>
      {editing && (
        <ContactDialog
          today={today}
          contact={contact}
          onSave={(contact) => change.mutate({ type: 'save', contact })}
          onClose={() => setEditing(false)}
          footer={
            <DeleteButton
              title="Kontakt löschen?"
              description={`„${fullName(contact)}“ wird für alle im Haushalt gelöscht.`}
              onConfirm={() => {
                change.mutate({ type: 'delete', id: contact.id })
                void navigate('/contacts', { replace: true })
              }}
            />
          }
        />
      )}
    </>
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
