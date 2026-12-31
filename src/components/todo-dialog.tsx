import { useState } from 'react'
import { DateField, FormDialog, TextField } from '@/components/form-dialog'
import { PushHint } from '@/components/push-hint'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import type { RepeatUnit } from '@/lib/dates'
import { hasPush } from '@/lib/features'
import { NO_SCHEDULE, type Todo, type TodoChange, type TodoSchedule } from '@/lib/todo-lists'

const unitLabels: Record<RepeatUnit, string> = {
  day: 'Tage',
  week: 'Wochen',
  month: 'Monate',
  year: 'Jahre',
}

interface TodoDialogProps {
  todo: Todo
  onChange: (change: TodoChange) => void
  onClose: () => void
}

export function TodoDialog({ todo, onChange, onClose }: TodoDialogProps) {
  const [title, setTitle] = useState(todo.title)
  const [date, setDate] = useState(todo.due_date ?? '')
  const [time, setTime] = useState(todo.due_time?.slice(0, 5) ?? '')
  const [unit, setUnit] = useState<RepeatUnit | ''>(todo.repeat_unit ?? '')
  const [every, setEvery] = useState(String(todo.repeat_every ?? 1))
  const invalidEvery = !/^[1-9]\d?$/.test(every)

  function schedule(): TodoSchedule {
    if (!date) return NO_SCHEDULE
    const due = { ...NO_SCHEDULE, due_date: date, due_time: time || null }
    if (!unit) return due
    // A new title or time must not move the rhythm.
    const start = date === todo.due_date ? (todo.repeat_start ?? date) : date
    return { ...due, repeat_every: Number(every), repeat_unit: unit, repeat_start: start }
  }

  return (
    <FormDialog
      title="Todo bearbeiten"
      disabled={!title.trim() || Boolean(date && unit && invalidEvery)}
      onSubmit={() =>
        onChange({ type: 'edit', id: todo.id, values: { title: title.trim(), ...schedule() } })
      }
      onClose={onClose}
      footer={
        <Button
          type="button"
          variant="destructive"
          className="h-11"
          onClick={() => {
            onChange({ type: 'delete', ids: [todo.id] })
            onClose()
          }}
        >
          Löschen
        </Button>
      }
    >
      <TextField label="Todo" value={title} onChange={setTitle} />
      <div className="grid grid-cols-2 gap-2">
        <DateField label="Fällig am" value={date} onChange={setDate} />
        {date && (
          <div className="grid min-w-0 gap-2">
            <Label htmlFor="todo-time">Uhrzeit</Label>
            <Input
              id="todo-time"
              type="time"
              className="appearance-none"
              value={time}
              onChange={(event) => setTime(event.target.value)}
            />
          </div>
        )}
      </div>
      {date ? (
        <>
          <div className="grid grid-cols-2 gap-2">
            <div className="grid min-w-0 gap-2">
              <Label htmlFor="todo-repeat">Wiederholen</Label>
              <NativeSelect
                id="todo-repeat"
                className="w-full"
                value={unit}
                onChange={(event) => setUnit(event.target.value as RepeatUnit | '')}
              >
                <NativeSelectOption value="">Nie</NativeSelectOption>
                {Object.entries(unitLabels).map(([value, label]) => (
                  <NativeSelectOption key={value} value={value}>
                    Alle … {label}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
            {unit && (
              <TextField
                label={`Alle wie viele ${unitLabels[unit]}?`}
                inputMode="numeric"
                aria-invalid={invalidEvery}
                value={every}
                onChange={(value) => setEvery(value.trim())}
              />
            )}
          </div>
          {hasPush && (
            <>
              <p className="text-sm text-muted-foreground">
                Ihr werdet {time ? `um ${time} Uhr` : 'um 9 Uhr'} erinnert, danach jeden Morgen um 9 Uhr,
                bis es erledigt ist.
              </p>
              <PushHint />
            </>
          )}
        </>
      ) : (
        hasPush && (
          <p className="text-sm text-muted-foreground">Mit einem Datum werdet ihr daran erinnert.</p>
        )
      )}
    </FormDialog>
  )
}
