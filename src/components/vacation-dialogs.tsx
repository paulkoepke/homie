import { useQuery } from '@tanstack/react-query'
import { ChevronRight, Plus } from 'lucide-react'
import { useId, useState } from 'react'
import { DateField, FormDialog, TextField } from '@/components/form-dialog'
import { ColorDot } from '@/components/person-tag'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Switch } from '@/components/ui/switch'
import { useToday } from '@/hooks/use-today'
import { formatDate } from '@/lib/dates'
import type { GermanState } from '@/lib/holidays'
import { travelWarnings } from '@/lib/identity-document'
import { identityDocumentsQuery } from '@/lib/identity-documents'
import { newRow } from '@/lib/new-row'
import {
  allowanceFor,
  applyVacationChange,
  daysPerYear,
  findOverlap,
  formatDays,
  formatNumber,
  formatPeriod,
  isValidPeriod,
  parseDays,
  type Vacation,
  vacationBalance,
  type VacationChange,
  type VacationPerson,
  vacationsOn,
} from '@/lib/vacation'

interface DialogProps {
  people: VacationPerson[]
  state: GermanState | null
  onChange: (change: VacationChange) => void
  onClose: () => void
}

interface VacationDialogProps extends DialogProps {
  /** Leave out to add one. */
  vacation?: Vacation
  start?: string
  end?: string
}

export function VacationDialog({
  vacation,
  people,
  state,
  onChange,
  onClose,
  ...initial
}: VacationDialogProps) {
  const [personId, setPersonId] = useState(
    vacation?.person_id ?? (people.length === 1 ? people[0].id : ''),
  )
  const [title, setTitle] = useState(vacation?.title ?? '')
  const [start, setStart] = useState(vacation?.start_date ?? initial.start ?? '')
  const [end, setEnd] = useState(vacation?.end_date ?? initial.end ?? '')
  const [halfStart, setHalfStart] = useState(vacation?.half_start ?? false)
  const [halfEnd, setHalfEnd] = useState(vacation?.half_end ?? false)
  const [row] = useState(() => vacation ?? newRow())
  const documents = useQuery(identityDocumentsQuery).data ?? []
  const today = useToday()

  const person = people.find(({ id }) => id === personId)
  const isSingleDay = start === end
  const edited: Vacation = {
    id: row.id,
    created_at: row.created_at,
    person_id: personId,
    title: title.trim(),
    start_date: start,
    end_date: end,
    half_start: halfStart,
    half_end: halfEnd && !isSingleDay,
  }
  const isValid = isValidPeriod(start, end)
  const overlap = isValid && person ? findOverlap(person, row.id, edited) : undefined

  return (
    <FormDialog
      title={vacation ? 'Urlaub bearbeiten' : 'Neuer Urlaub'}
      disabled={!isValid || !person || Boolean(overlap)}
      onSubmit={() => onChange({ type: 'save', vacation: edited })}
      onClose={onClose}
      footer={
        vacation && (
          <Button
            type="button"
            variant="destructive"
            className="h-11"
            onClick={() => {
              onChange({ type: 'delete', id: vacation.id })
              onClose()
            }}
          >
            Löschen
          </Button>
        )
      }
    >
      <div className="grid gap-2">
        <Label htmlFor="vacation-person">Wer</Label>
        <NativeSelect
          id="vacation-person"
          className="w-full"
          value={personId}
          onChange={(event) => setPersonId(event.target.value)}
        >
          <NativeSelectOption value="" disabled>
            Bitte wählen
          </NativeSelectOption>
          {people.map(({ id, name }) => (
            <NativeSelectOption key={id} value={id}>
              {name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <TextField
        label="Titel (optional)"
        placeholder="Ostsee"
        autoCapitalize="sentences"
        value={title}
        onChange={setTitle}
      />
      <div className="grid grid-cols-2 gap-2">
        <DateField label="Erster Tag" value={start} onChange={setStart} />
        <DateField label="Letzter Tag" min={start} value={end} onChange={setEnd} />
      </div>
      <SwitchField
        label={isSingleDay ? 'Nur ein halber Tag' : 'Erster Tag nur halb'}
        checked={halfStart}
        onChange={setHalfStart}
      />
      {!isSingleDay && (
        <SwitchField label="Letzter Tag nur halb" checked={halfEnd} onChange={setHalfEnd} />
      )}
      {start && end && end < start && (
        <p className="text-sm text-destructive">Der letzte Tag liegt vor dem ersten.</p>
      )}
      {overlap && person && (
        <p className="text-sm text-destructive">
          {person.name} hat in der Zeit schon Urlaub ({formatPeriod(overlap)}).
        </p>
      )}
      {isValid && !overlap && <Cost vacation={edited} people={people} state={state} />}
      {isValid &&
        person &&
        travelWarnings(documents, edited, today).map((warning) => (
          <p key={warning} className="rounded-lg border border-primary bg-secondary px-3 py-2 text-sm">
            {warning}
          </p>
        ))}
    </FormDialog>
  )
}

interface CostProps extends Pick<DialogProps, 'people' | 'state'> {
  vacation: Vacation
}

/** What a vacation takes from the days of each year, as if it was already saved. */
function Cost({ vacation, people, state }: CostProps) {
  const person = applyVacationChange(people, { type: 'save', vacation }).find(
    ({ id }) => id === vacation.person_id,
  )
  const years = daysPerYear(vacation, state)
  return (
    <div className="rounded-lg bg-muted px-3 py-2 text-sm">
      {years.map(({ year, days }) => {
        const left = person && vacationBalance(person, year, state).left
        return (
          <p key={year}>
            {years.length > 1 && `${year}: `}
            <strong>{days === 0 ? 'Kein Urlaubstag' : formatUsedDays(days)}</strong>
            {left !== undefined &&
              (left < 0 ? (
                <span className="text-destructive">, {formatDays(-left)} zu viel</span>
              ) : (
                `, danach ${formatNumber(left)} übrig`
              ))}
          </p>
        )
      })}
    </div>
  )
}

const formatUsedDays = (days: number) =>
  `${formatNumber(days)} ${days === 1 ? 'Urlaubstag' : 'Urlaubstage'}`

interface SwitchFieldProps {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}

export function SwitchField({ label, checked, onChange }: SwitchFieldProps) {
  const id = useId()
  return (
    <div className="flex min-h-8 items-center justify-between">
      <Label htmlFor={id}>{label}</Label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  )
}

interface DayDialogProps {
  date: string
  holiday?: string
  people: VacationPerson[]
  onEdit: (vacation: Vacation) => void
  onAdd: () => void
  onClose: () => void
}

/** Who is off on a day, to edit one of the vacations or to start another one. */
export function VacationDayDialog({
  date,
  holiday,
  people,
  onEdit,
  onAdd,
  onClose,
}: DayDialogProps) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>
            {formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}
          </DialogTitle>
        </DialogHeader>
        {holiday && <p className="text-muted-foreground">{holiday}</p>}
        <ul className="divide-y rounded-xl border bg-card">
          {vacationsOn(people, date).map(({ person, vacation }) => (
            <li key={vacation.id}>
              <button
                type="button"
                className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left"
                onClick={() => onEdit(vacation)}
              >
                <ColorDot color={person.color} />
                <span className="min-w-0 flex-1 break-words">
                  {person.name}
                  <span className="block text-sm text-muted-foreground">
                    {[vacation.title, formatPeriod(vacation)].filter(Boolean).join(', ')}
                  </span>
                </span>
                <ChevronRight aria-hidden className="size-5 text-muted-foreground" />
              </button>
            </li>
          ))}
        </ul>
        <Button variant="outline" className="h-11" onClick={onAdd}>
          <Plus aria-hidden />
          Neuer Urlaub ab diesem Tag
        </Button>
      </DialogContent>
    </Dialog>
  )
}

interface AllowanceDialogProps extends Omit<DialogProps, 'people'> {
  person: VacationPerson
  year: number
}

/** How many days someone has in a year. */
export function AllowanceDialog({ person, year, state, onChange, onClose }: AllowanceDialogProps) {
  const allowance = allowanceFor(person, year)
  const [daysInput, setDaysInput] = useState(allowance ? formatNumber(allowance.days) : '')
  const [carriedInput, setCarriedInput] = useState(
    allowance?.carried_over ? formatNumber(allowance.carried_over) : '',
  )
  const days = parseDays(daysInput)
  const carriedOver = carriedInput.trim() ? parseDays(carriedInput) : 0
  const leftBefore = vacationBalance(person, year - 1, state).left

  function save() {
    if (days === undefined || carriedOver === undefined) return
    onChange({
      type: 'save-allowance',
      allowance: { person_id: person.id, year, days, carried_over: carriedOver },
    })
  }

  return (
    <FormDialog
      title={person.name}
      disabled={days === undefined || carriedOver === undefined}
      onSubmit={save}
      onClose={onClose}
    >
      <div className="grid grid-cols-2 items-start gap-2">
        <TextField
          label={`Urlaubstage ${year}`}
          inputMode="decimal"
          placeholder="30"
          aria-invalid={daysInput.trim() !== '' && days === undefined}
          value={daysInput}
          onChange={setDaysInput}
        />
        <TextField
          label={`Rest aus ${year - 1}`}
          inputMode="decimal"
          placeholder="0"
          hint={
            leftBefore !== undefined && leftBefore > 0
              ? `Laut Kalender ${formatNumber(leftBefore)} übrig`
              : undefined
          }
          aria-invalid={carriedOver === undefined}
          value={carriedInput}
          onChange={setCarriedInput}
        />
      </div>
    </FormDialog>
  )
}
