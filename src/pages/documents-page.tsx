import { useQuery } from '@tanstack/react-query'
import { BookUser, CarFront, FileText, IdCard, type LucideIcon, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { ErrorText } from '@/components/error-text'
import { FactSection } from '@/components/fact-section'
import { IdentityDocumentDialog } from '@/components/identity-document-dialog'
import { PageHeader } from '@/components/page-header'
import { PersonTag } from '@/components/person-tag'
import { QueryStatus } from '@/components/query-status'
import { Button } from '@/components/ui/button'
import { useToday } from '@/hooks/use-today'
import { hasPush } from '@/lib/features'
import {
  describeExpiry,
  type DocumentStatus,
  documentStatus,
  documentTitle,
  type IdentityDocument,
  type IdentityDocumentKind,
} from '@/lib/identity-document'
import { identityDocumentsQuery, useChangeIdentityDocuments } from '@/lib/identity-documents'
import { CHANGE_ERROR } from '@/lib/messages'
import { cn } from '@/lib/utils'

const icons: Record<IdentityDocumentKind, LucideIcon> = {
  id_card: IdCard,
  passport: BookUser,
  driving_license: CarFront,
  other: FileText,
}

const sections: [status: DocumentStatus, title: string][] = [
  ['expired', 'Abgelaufen'],
  ['soon', 'Läuft bald ab'],
  ['valid', 'Gültig'],
]

export function DocumentsPage() {
  const documents = useQuery(identityDocumentsQuery)
  const change = useChangeIdentityDocuments()
  const today = useToday()
  const [openId, setOpenId] = useState<string>()

  const sorted =
    documents.data?.toSorted((a, b) => a.expiry_date.localeCompare(b.expiry_date)) ?? []
  const open = sorted.find(({ id }) => id === openId)

  return (
    <>
      <PageHeader
        title="Ausweise"
        action={
          <Button
            variant="ghost"
            aria-label="Neuer Ausweis"
            className="size-11"
            disabled={!documents.data}
            onClick={() => setOpenId('new')}
          >
            <Plus aria-hidden className="size-6" />
          </Button>
        }
      />
      {change.isError && <ErrorText>{CHANGE_ERROR}</ErrorText>}
      {!documents.data ? (
        <QueryStatus queries={[documents]} />
      ) : sorted.length === 0 ? (
        <div className="grid justify-items-center gap-4 py-6 text-center">
          <p className="text-muted-foreground">
            Tragt ein, wann Ausweise, Pässe und Führerscheine ablaufen
            {hasPush && ', und werdet rechtzeitig erinnert'}.
          </p>
          <Button className="h-11 text-base" onClick={() => setOpenId('new')}>
            <Plus aria-hidden />
            Neuer Ausweis
          </Button>
        </div>
      ) : (
        <div className="grid gap-6">
          {sections.map(([status, title]) => {
            const entries = sorted.filter(
              ({ expiry_date }) => documentStatus(expiry_date, today) === status,
            )
            return (
              entries.length > 0 && (
                <FactSection key={status} title={title} highlighted={status !== 'valid'}>
                  <ul className="divide-y">
                    {entries.map((document) => (
                      <li key={document.id}>
                        <DocumentRow
                          document={document}
                          today={today}
                          highlighted={status !== 'valid'}
                          onOpen={() => setOpenId(document.id)}
                        />
                      </li>
                    ))}
                  </ul>
                </FactSection>
              )
            )
          })}
          {hasPush && (
            <p className="text-sm text-muted-foreground">
              Die Erinnerung kommt 3 Monate und noch einmal 4 Wochen vorher, nur an die Person
              selbst. Ist sie in den{' '}
              <Link to="/settings" className="font-medium text-primary underline">
                Einstellungen
              </Link>{' '}
              mit keinem Konto verknüpft („Das bin ich“), geht sie an alle im Haushalt.
            </p>
          )}
        </div>
      )}
      {(openId === 'new' || open) && (
        <IdentityDocumentDialog
          key={openId}
          document={open}
          onChange={change.mutate}
          onClose={() => setOpenId(undefined)}
        />
      )}
    </>
  )
}

interface DocumentRowProps {
  document: IdentityDocument
  today: string
  highlighted: boolean
  onOpen: () => void
}

function DocumentRow({ document, today, highlighted, onOpen }: DocumentRowProps) {
  const Icon = icons[document.kind]
  return (
    <button
      type="button"
      className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left"
      onClick={onOpen}
    >
      <Icon
        aria-hidden
        className={cn('size-6 shrink-0', highlighted ? 'text-primary' : 'text-muted-foreground')}
      />
      <span className="min-w-0 flex-1">
        <span className="block font-heading text-lg font-medium break-words">
          {documentTitle(document)}
        </span>
        <span className="block text-sm text-muted-foreground">
          {describeExpiry(document.expiry_date, today)}
        </span>
      </span>
      <PersonTag id={document.person_id} />
    </button>
  )
}
