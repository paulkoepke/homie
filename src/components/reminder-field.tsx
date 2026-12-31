import { useState } from 'react'
import { PushHint } from '@/components/push-hint'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { hasPush } from '@/lib/features'
import { isReminderOver, reminderOptions } from '@/lib/reminders'

interface ReminderFieldProps {
  date: string
  time: string
  /** In a series, the next reminder is always still to come. */
  repeats?: boolean
  /** Minutes before the start, null for no reminder. */
  value: number | null
  onChange: (value: number | null) => void
}

export function ReminderField({ date, time, repeats, value, onChange }: ReminderFieldProps) {
  const [now] = useState(() => new Date())
  // Nothing could send it.
  if (!hasPush) return null

  return (
    <div className="grid gap-2">
      <Label htmlFor="reminder">Erinnerung</Label>
      <NativeSelect
        id="reminder"
        className="w-full"
        value={value ?? ''}
        onChange={({ target }) => onChange(target.value === '' ? null : Number(target.value))}
      >
        <NativeSelectOption value="">Keine</NativeSelectOption>
        {reminderOptions(time).map(({ minutes, label }) => (
          <NativeSelectOption key={minutes} value={minutes}>
            {label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      {value !== null && !repeats && isReminderOver(date, time, value, now) && (
        <p className="text-sm text-muted-foreground">Dieser Zeitpunkt ist schon vorbei.</p>
      )}
      {value !== null && <PushHint />}
    </div>
  )
}
