import { useId, useState } from 'react'
import { FormDialog, TextField } from '@/components/form-dialog'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { kindLabels, type ListKind, listKinds } from '@/lib/catalog'
import type { ShoppingList } from '@/lib/list-items'
import { newRow } from '@/lib/new-row'

interface NewListDialogProps {
  onAdd: (list: ShoppingList) => void
  onClose: () => void
}

export function NewListDialog({ onAdd, onClose }: NewListDialogProps) {
  const id = useId()
  const [name, setName] = useState('')
  const [kind, setKind] = useState<ListKind>('other')

  return (
    <FormDialog
      title="Neue Einkaufsliste"
      disabled={!name.trim()}
      onSubmit={() => onAdd({ ...newRow(), name: name.trim(), kind, is_default: false })}
      onClose={onClose}
    >
      <TextField label="Name" placeholder="z. B. Geburtstag" value={name} onChange={setName} />
      <div className="grid gap-2">
        <Label htmlFor={id}>Abteilungen</Label>
        <NativeSelect
          id={id}
          className="w-full"
          value={kind}
          onChange={(event) => setKind(event.target.value as ListKind)}
        >
          {listKinds.map((kind) => (
            <NativeSelectOption key={kind} value={kind}>
              {kind === 'other' ? kindLabels.other : `Wie im Laden: ${kindLabels[kind]}`}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
    </FormDialog>
  )
}
