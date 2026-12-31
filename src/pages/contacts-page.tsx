import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { ContactAvatar } from '@/components/contact-avatar'
import { ContactDialog } from '@/components/contact-dialog'
import { ErrorText } from '@/components/error-text'
import { PageHeader } from '@/components/page-header'
import { QueryStatus } from '@/components/query-status'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useToday } from '@/hooks/use-today'
import { contactSections, fullName, searchContacts } from '@/lib/contact'
import { contactsQuery, useChangeContacts } from '@/lib/contacts'
import { CHANGE_ERROR } from '@/lib/messages'

export function ContactsPage() {
  const contacts = useQuery(contactsQuery)
  const change = useChangeContacts()
  const today = useToday()
  const [search, setSearch] = useState('')
  const [creating, setCreating] = useState(false)
  const sections = contactSections(searchContacts(contacts.data ?? [], search))

  return (
    <>
      <PageHeader
        title="Kontakte"
        action={
          <Button
            variant="ghost"
            aria-label="Neuer Kontakt"
            className="size-11"
            onClick={() => setCreating(true)}
          >
            <Plus aria-hidden className="size-6" />
          </Button>
        }
      />
      {change.isError && <ErrorText>{CHANGE_ERROR}</ErrorText>}
      {!contacts.data ? (
        <QueryStatus queries={[contacts]} />
      ) : contacts.data.length === 0 ? (
        <p className="py-6 text-center text-muted-foreground">Noch keine Kontakte eingetragen.</p>
      ) : (
        <>
          <Input
            type="search"
            aria-label="Kontakte suchen"
            placeholder="Suchen"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          {sections.map(({ letter, contacts }) => (
            <section key={letter} className="mt-5">
              <h2 className="mb-1 text-sm font-bold text-primary">{letter}</h2>
              <ul className="divide-y rounded-xl border bg-card">
                {contacts.map((contact) => (
                  <li key={contact.id}>
                    <Link
                      to={`/contacts/${contact.id}`}
                      className="flex min-h-14 items-center gap-3 px-3 py-2"
                    >
                      <ContactAvatar contact={contact} />
                      <span className="min-w-0 break-words">{fullName(contact)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {sections.length === 0 && (
            <p className="mt-4 text-muted-foreground">Nichts gefunden.</p>
          )}
        </>
      )}
      {creating && (
        <ContactDialog
          today={today}
          onSave={(contact) => change.mutate({ type: 'save', contact })}
          onClose={() => setCreating(false)}
        />
      )}
    </>
  )
}
