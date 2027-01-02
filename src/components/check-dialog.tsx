import { useId, useState } from 'react'
import { DateField, FormDialog } from '@/components/form-dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import type { HealthChange } from '@/lib/health'
import { type CheckEntry, type CheckRecord, formatInterval } from '@/lib/health-checks'

const INTERVALS = [3, 6, 12, 24, 36, 60, 120]

const inMonths = (months: number) =>
  months % 12 === 0
    ? `in ${months / 12} ${months === 12 ? 'Jahr' : 'Jahren'}`
    : `in ${months} Monaten`

interface CheckDialogProps {
  entry: CheckEntry
  today: string
  onChange: (change: HealthChange) => void
  onClose: () => void
}

/** Explains a check and records when it was done. */
export function CheckDialog({ entry, today, onChange, onClose }: CheckDialogProps) {
  const { check, due, stage } = entry
  const record: CheckRecord = entry.record ?? {
    check_id: check.id,
    last_date: null,
    interval_months: null,
    hidden: false,
  }
  const id = useId()
  // What is due has been done again.
  const isDue = due !== null && due <= today
  const [date, setDate] = useState((!isDue && record.last_date) || today)
  const [interval, setInterval] = useState(
    String(record.interval_months ?? check.methods?.[0].months ?? ''),
  )
  const options = check.methods ?? INTERVALS.map((months) => ({ months, label: inMonths(months) }))

  function save(change: Partial<CheckRecord>) {
    onChange({ type: 'save-check', check: { ...record, ...change } })
    onClose()
  }

  return (
    <FormDialog
      title={check.name}
      disabled={!date || date > today}
      onSubmit={() =>
        save({ last_date: date, interval_months: interval ? Number(interval) : null, hidden: false })
      }
      onClose={onClose}
      footer={
        <div className="flex gap-2 *:flex-1">
          {record.last_date && (
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => save({ last_date: null, interval_months: null })}
            >
              Zurücksetzen
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            className="h-11"
            onClick={() => save({ hidden: !record.hidden })}
          >
            {record.hidden ? 'Wieder anzeigen' : 'Ausblenden'}
          </Button>
        </div>
      }
    >
      <div className="grid gap-2 text-sm text-muted-foreground">
        <p>{check.description}</p>
        <p>
          Empfohlen ab {stage.from}
          {stage.until && ` bis ${stage.until - 1}`} Jahren, {formatInterval(stage.months)}.{' '}
          <a href={check.source} target="_blank" rel="noreferrer" className="underline">
            Quelle
          </a>
        </p>
      </div>
      <DateField label="Gemacht am" max={today} value={date} onChange={setDate} />
      <div className="grid gap-2">
        <Label htmlFor={id}>{check.methods ? 'Methode' : 'Wieder'}</Label>
        <NativeSelect
          id={id}
          className="w-full"
          value={interval}
          onChange={(event) => setInterval(event.target.value)}
        >
          {!check.methods && <NativeSelectOption value="">Wie empfohlen</NativeSelectOption>}
          {options.map(({ months, label }) => (
            <NativeSelectOption key={months} value={months}>
              {label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
    </FormDialog>
  )
}
