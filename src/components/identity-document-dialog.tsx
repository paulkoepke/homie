import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { DeleteButton } from '@/components/delete-button'
import { DateField, FormDialog, TextField } from '@/components/form-dialog'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import {
  documentKindLabels,
  documentKinds,
  documentTitle,
  type IdentityDocument,
  type IdentityDocumentChange,
  type IdentityDocumentKind,
} from '@/lib/identity-document'
import { newRow } from '@/lib/new-row'
import { vacationsQuery } from '@/lib/vacations'

interface IdentityDocumentDialogProps {
  /** Without one, a new document is created. */
  document?: IdentityDocument
  onChange: (change: IdentityDocumentChange) => void
  onClose: () => void
}

export function IdentityDocumentDialog({
  document,
  onChange,
  onClose,
}: IdentityDocumentDialogProps) {
  const people = useQuery(vacationsQuery).data
  const [kind, setKind] = useState<IdentityDocumentKind>(document?.kind ?? 'id_card')
  const [name, setName] = useState(document?.name ?? '')
  const [expiryDate, setExpiryDate] = useState(document?.expiry_date ?? '')
  const [chosenPersonId, setPersonId] = useState(document?.person_id ?? null)
  // Someone may have been deleted on another device.
  const personId =
    people && !people.some(({ id }) => id === chosenPersonId) ? null : chosenPersonId

  function save() {
    const { id, created_at } = document ?? newRow()
    onChange({
      type: 'save',
      document: {
        id,
        created_at,
        kind,
        name: kind === 'other' ? name.trim() : '',
        expiry_date: expiryDate,
        person_id: personId,
      },
    })
  }

  return (
    <FormDialog
      title={document ? 'Ausweis bearbeiten' : 'Neuer Ausweis'}
      disabled={!expiryDate || (kind === 'other' && !name.trim())}
      onSubmit={save}
      onClose={onClose}
      footer={
        document && (
          <DeleteButton
            title="Ausweis löschen?"
            description={`„${documentTitle(document)}“ wird für alle im Haushalt gelöscht. Wenn er verlängert wurde, ändere stattdessen das Datum.`}
            onConfirm={() => {
              onChange({ type: 'delete', id: document.id })
              onClose()
            }}
          />
        )
      }
    >
      <div className="grid gap-2">
        <Label htmlFor="document-kind">Art</Label>
        <NativeSelect
          id="document-kind"
          className="w-full"
          value={kind}
          onChange={(event) => setKind(event.target.value as IdentityDocumentKind)}
        >
          {documentKinds.map((value) => (
            <NativeSelectOption key={value} value={value}>
              {documentKindLabels[value]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      {kind === 'other' && (
        <TextField
          label="Name"
          placeholder="z. B. Aufenthaltstitel"
          maxLength={100}
          value={name}
          onChange={setName}
        />
      )}
      {people && people.length > 0 ? (
        <div className="grid gap-2">
          <Label htmlFor="document-person">Person</Label>
          <NativeSelect
            id="document-person"
            className="w-full"
            value={personId ?? ''}
            onChange={(event) => setPersonId(event.target.value || null)}
          >
            <NativeSelectOption value="">Keine</NativeSelectOption>
            {people.map(({ id, name }) => (
              <NativeSelectOption key={id} value={id}>
                {name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Personen zum Zuordnen könnt ihr in den Einstellungen anlegen.
        </p>
      )}
      <DateField label="Gültig bis" value={expiryDate} onChange={setExpiryDate} />
    </FormDialog>
  )
}
