import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ContactAvatar } from '@/components/contact-avatar'
import { ContactDialog } from '@/components/contact-dialog'
import { ContactFacts } from '@/components/contact-facts'
import { DeleteButton } from '@/components/delete-button'
import { ErrorText } from '@/components/error-text'
import { FactSection } from '@/components/fact-section'
import { PageHeader } from '@/components/page-header'
import { QueryStatus } from '@/components/query-status'
import { Button } from '@/components/ui/button'
import { useToday } from '@/hooks/use-today'
import { fullName } from '@/lib/contact'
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
        <ContactFacts contact={contact} today={today} />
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
