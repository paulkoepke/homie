import { type ReactNode, useState } from 'react'
import { AddressFields } from '@/components/address-fields'
import { DateField, FormDialog, TextField } from '@/components/form-dialog'
import { ReminderField } from '@/components/reminder-field'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { type Address, trimAddress } from '@/lib/address'
import { nextBirthday } from '@/lib/birthdays'
import type { Contact } from '@/lib/contact'
import { newRow } from '@/lib/new-row'
import { DEFAULT_REMINDER } from '@/lib/reminders'

interface ContactDialogProps {
  /** Without one, a new contact is created. */
  contact?: Contact
  today: string
  onSave: (contact: Contact) => void
  onClose: () => void
  footer?: ReactNode
}

export function ContactDialog({ contact, today, onSave, onClose, footer }: ContactDialogProps) {
  const [values, setValues] = useState({
    first_name: contact?.first_name ?? '',
    last_name: contact?.last_name ?? '',
    phone: contact?.phone ?? '',
    email: contact?.email ?? '',
    note: contact?.note ?? '',
  })

  const [address, setAddress] = useState<Address>(
    contact ?? { street: '', house_number: '', postal_code: '', city: '' },
  )
  const [birthday, setBirthday] = useState(contact?.birthday ?? '')
  const [yearKnown, setYearKnown] = useState(contact?.birth_year_known ?? true)
  const [remindBefore, setRemindBefore] = useState(
    contact?.birthday ? contact.birthday_remind_before : DEFAULT_REMINDER,
  )

  /** Connects a field of the form with its value. */
  const field = (key: keyof typeof values) => ({
    value: values[key],
    onChange: (value: string) => setValues((values) => ({ ...values, [key]: value })),
  })

  function save() {
    onSave({
      ...(contact ?? newRow()),
      first_name: values.first_name.trim(),
      last_name: values.last_name.trim(),
      phone: values.phone.trim(),
      email: values.email.trim(),
      ...trimAddress(address),
      note: values.note.trim(),
      birthday: birthday || null,
      birth_year_known: yearKnown,
      birthday_remind_before: birthday ? remindBefore : null,
    })
  }

  return (
    <FormDialog
      title={contact ? 'Kontakt bearbeiten' : 'Neuer Kontakt'}
      disabled={!values.first_name.trim() && !values.last_name.trim()}
      onSubmit={save}
      onClose={onClose}
      footer={footer}
    >
      <p className="text-sm text-muted-foreground">
        Vor- oder Nachname reicht. Bei Firmen kommt der Name in eines der beiden Felder.
      </p>
      <TextField label="Vorname" autoCapitalize="words" {...field('first_name')} />
      <TextField label="Nachname" autoCapitalize="words" {...field('last_name')} />
      <TextField label="Telefon" type="tel" {...field('phone')} />
      <TextField label="E-Mail" type="email" {...field('email')} />
      <AddressFields value={address} onChange={setAddress} />
      <DateField label="Geburtstag" max={today} value={birthday} onChange={setBirthday} />
      {birthday && (
        <>
          <label className="flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              className="size-5 shrink-0 accent-primary"
              checked={!yearKnown}
              onChange={(event) => setYearKnown(!event.target.checked)}
            />
            <span>
              Geburtsjahr unbekannt
              <span className="block text-sm text-muted-foreground">
                Dann zählen nur Tag und Monat.
              </span>
            </span>
          </label>
          <ReminderField
            date={nextBirthday(birthday, today)}
            time=""
            value={remindBefore}
            onChange={setRemindBefore}
          />
        </>
      )}
      <div className="grid gap-2">
        <Label htmlFor="contact-note">Notiz</Label>
        <Textarea
          id="contact-note"
          placeholder="z. B. Öffnungszeiten oder Kundennummer"
          value={values.note}
          onChange={(event) => field('note').onChange(event.target.value)}
        />
      </div>
    </FormDialog>
  )
}
