import { useId, useState } from 'react'
import { DeleteButton } from '@/components/delete-button'
import { ErrorText } from '@/components/error-text'
import { TimeInput } from '@/components/date-time-input'
import { DateField, FormDialog, TextField } from '@/components/form-dialog'
import { Label } from '@/components/ui/label'
import {
  NativeSelect,
  NativeSelectOptGroup,
  NativeSelectOption,
} from '@/components/ui/native-select'
import { Switch } from '@/components/ui/switch'
import {
  type Countdown,
  type CountdownChange,
  isFuture,
  type LinkData,
  type LinkKey,
  linkKeys,
  linkOptions,
} from '@/lib/countdown'
import { formatDate } from '@/lib/dates'
import { newRow } from '@/lib/new-row'

const linkGroups: { label: string; keys: LinkKey[] }[] = [
  { label: 'Termine', keys: ['appointment_id'] },
  { label: 'Urlaube', keys: ['vacation_id'] },
  { label: 'Geburtstage', keys: ['contact_id', 'pet_id'] },
]

interface CountdownDialogProps {
  /** Without one, a new countdown is created. */
  countdown?: Countdown
  data: LinkData
  onChange: (change: CountdownChange) => void
  onClose: () => void
}

export function CountdownDialog({ countdown, data, onChange, onClose }: CountdownDialogProps) {
  const id = useId()
  const [now] = useState(() => new Date())
  const [countsUp, setCountsUp] = useState(countdown?.counts_up ?? false)
  // Empty for a day of its own, otherwise "appointment_id:…".
  const [link, setLink] = useState(() => {
    const key = linkKeys.find((key) => countdown?.[key])
    return key ? `${key}:${countdown?.[key]}` : ''
  })
  const [title, setTitle] = useState(countdown?.title ?? '')
  const [date, setDate] = useState(countdown?.date ?? '')
  const [time, setTime] = useState(countdown?.time?.slice(0, 5) ?? '')
  const [pinned, setPinned] = useState(countdown?.pinned ?? false)

  const options = linkOptions(data, now, countdown)
  const linked = countsUp
    ? undefined
    : options.find((option) => `${option.key}:${option.id}` === link)
  const startsLater = countsUp && date !== '' && isFuture({ date, time: time || null }, now)

  function save() {
    onChange({
      type: 'save',
      countdown: {
        ...(countdown ?? newRow()),
        title: linked ? '' : title.trim(),
        date: linked ? null : date,
        time: linked ? null : time || null,
        counts_up: countsUp,
        appointment_id: null,
        vacation_id: null,
        contact_id: null,
        pet_id: null,
        ...(linked && { [linked.key]: linked.id }),
        pinned,
      },
    })
  }

  return (
    <FormDialog
      title={countdown ? 'Countdown bearbeiten' : 'Neuer Countdown'}
      disabled={!linked && (!title.trim() || !date || startsLater)}
      onSubmit={save}
      onClose={onClose}
      footer={
        countdown && (
          <DeleteButton
            title="Countdown löschen?"
            description={`Der Countdown wird für alle im Haushalt gelöscht.${linked ? ` „${linked.title}“ selbst bleibt.` : ''}`}
            onConfirm={() => {
              onChange({ type: 'delete', id: countdown.id })
              onClose()
            }}
          />
        )
      }
    >
      <div className="grid gap-2">
        <Label htmlFor={`${id}-direction`}>Richtung</Label>
        <NativeSelect
          id={`${id}-direction`}
          className="w-full"
          value={countsUp ? 'up' : 'down'}
          onChange={(event) => setCountsUp(event.target.value === 'up')}
        >
          <NativeSelectOption value="down">Runterzählen bis zu einem Tag</NativeSelectOption>
          <NativeSelectOption value="up">Hochzählen seit einem Tag</NativeSelectOption>
        </NativeSelect>
      </div>
      {!countsUp && options.length > 0 && (
        <div className="grid gap-2">
          <Label htmlFor={`${id}-link`}>Bis</Label>
          <NativeSelect
            id={`${id}-link`}
            className="w-full"
            value={linked ? link : ''}
            onChange={(event) => setLink(event.target.value)}
          >
            <NativeSelectOption value="">Eigenes Datum</NativeSelectOption>
            {linkGroups.map(({ label, keys }) => {
              const group = options.filter(({ key }) => keys.includes(key))
              return (
                group.length > 0 && (
                  <NativeSelectOptGroup key={label} label={label}>
                    {group.map((option) => (
                      <NativeSelectOption key={option.id} value={`${option.key}:${option.id}`}>
                        {option.title},{' '}
                        {formatDate(option.date, {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                        })}
                      </NativeSelectOption>
                    ))}
                  </NativeSelectOptGroup>
                )
              )
            })}
          </NativeSelect>
          {linked && (
            <p className="text-sm text-muted-foreground">
              Name und Datum ändern sich automatisch mit.
            </p>
          )}
        </div>
      )}
      {!linked && (
        <>
          <TextField
            label="Name"
            placeholder={countsUp ? 'z. B. Kennengelernt' : 'z. B. Silvester'}
            value={title}
            onChange={setTitle}
          />
          <div className="grid gap-2">
            <div className="grid grid-cols-2 gap-2">
              <DateField label="Datum" value={date} onChange={setDate} />
              <div className="grid min-w-0 content-start gap-2">
                <Label htmlFor={`${id}-time`}>Uhrzeit (optional)</Label>
                <TimeInput id={`${id}-time`} value={time} onChange={setTime} />
              </div>
            </div>
            {startsLater && <ErrorText>Hochzählen geht nur ab einem vergangenen Tag.</ErrorText>}
          </div>
        </>
      )}
      <div className="flex min-h-11 items-center justify-between gap-3">
        <Label htmlFor={`${id}-pinned`}>Auf der Startseite zeigen</Label>
        <Switch id={`${id}-pinned`} checked={pinned} onCheckedChange={setPinned} />
      </div>
    </FormDialog>
  )
}
