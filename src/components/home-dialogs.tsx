import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { AddressFields } from '@/components/address-fields'
import { CostChart } from '@/components/cost-chart'
import { DeleteButton } from '@/components/delete-button'
import { ErrorText } from '@/components/error-text'
import { DateField, FormDialog, TextField } from '@/components/form-dialog'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Switch } from '@/components/ui/switch'
import { type Address, trimAddress } from '@/lib/address'
import { formatLongDate } from '@/lib/dates'
import { formatEuros, parseEuros } from '@/lib/euros'
import { type CostType, costHistory, type Home, type HomeChange } from '@/lib/home'
import { type GermanState, germanStates, stateLabels } from '@/lib/holidays'
import { newRow } from '@/lib/new-row'

interface HomeDialogProps {
  home: Home
  onChange: (change: HomeChange) => void
  onClose: () => void
}

export function AddressDialog({ home, onChange, onClose }: HomeDialogProps) {
  const [address, setAddress] = useState<Address>(home)
  const [state, setState] = useState<GermanState | ''>(home.state ?? '')

  return (
    <FormDialog
      title="Adresse"
      disabled={false}
      onSubmit={() =>
        onChange({
          type: 'address',
          id: home.id,
          address: { ...trimAddress(address), state: state || null },
        })
      }
      onClose={onClose}
    >
      <AddressFields value={address} onChange={setAddress} />
      <div className="grid gap-2">
        <Label htmlFor="state">Bundesland</Label>
        <NativeSelect
          id="state"
          className="w-full"
          aria-describedby="state-hint"
          value={state}
          onChange={(event) => setState(event.target.value as GermanState | '')}
        >
          <NativeSelectOption value="">Keine Angabe</NativeSelectOption>
          {germanStates.map((value) => (
            <NativeSelectOption key={value} value={value}>
              {stateLabels[value]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <p id="state-hint" className="text-sm text-muted-foreground">
          Bestimmt die Feiertage im Urlaubskalender.
        </p>
      </div>
    </FormDialog>
  )
}

export function ResidentsDialog({ home, onChange, onClose }: HomeDialogProps) {
  const [input, setInput] = useState(String(home.residents))
  const residents = Number(input)

  return (
    <FormDialog
      title="Personen im Haushalt"
      disabled={!/^\d+$/.test(input) || residents < 1 || residents > 99}
      onSubmit={() => onChange({ type: 'residents', id: home.id, residents })}
      onClose={onClose}
    >
      <TextField
        label="Anzahl"
        inputMode="numeric"
        hint="Durch so viele Personen werden die Kosten geteilt."
        value={input}
        onChange={(value) => setInput(value.trim())}
      />
    </FormDialog>
  )
}

interface AmountFieldProps {
  label: string
  placeholder?: string
  value: string
  onChange: (value: string) => void
}

export function AmountField({ label, placeholder = 'z. B. 49,90', value, onChange }: AmountFieldProps) {
  const invalid = parseEuros(value) === undefined
  return (
    <div className="grid gap-2">
      <Label htmlFor="amount">{label}</Label>
      <Input
        id="amount"
        aria-invalid={invalid}
        inputMode="decimal"
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {invalid && <ErrorText>Bitte gib den Betrag als Zahl ein, zum Beispiel 49,90.</ErrorText>}
    </div>
  )
}

function InTotalField({ value, onChange }: { value: boolean; onChange: (value: boolean) => void }) {
  return (
    <div className="grid gap-1">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <Label htmlFor="in-total">Zum Gesamtbetrag zählen</Label>
        <Switch id="in-total" checked={value} onCheckedChange={onChange} />
      </div>
      <p className="text-sm text-muted-foreground">
        Ausschalten, wenn der Betrag schon in einem anderen steckt, z. B. Wasser in den
        Nebenkosten.
      </p>
    </div>
  )
}

interface DatedDialogProps extends HomeDialogProps {
  today: string
}

export function NewCostTypeDialog({ home, today, onChange, onClose }: DatedDialogProps) {
  const [name, setName] = useState('')
  const [input, setInput] = useState('')
  const [date, setDate] = useState(today)
  const [inTotal, setInTotal] = useState(true)
  const amount = parseEuros(input)

  function handleSubmit() {
    const costType = { ...newRow(), home_id: home.id, name: name.trim(), in_total: inTotal }
    onChange({ type: 'add-type', costType })
    if (amount != null) {
      onChange({ type: 'add-cost', cost: { ...newRow(), type_id: costType.id, date, amount } })
    }
  }

  return (
    <FormDialog
      title="Neue Kosten"
      disabled={!name.trim() || amount === undefined || !date}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <TextField label="Name" placeholder="z. B. Strom" value={name} onChange={setName} />
      <AmountField label="Betrag pro Monat in € (optional)" value={input} onChange={setInput} />
      <DateField label="Gilt ab" max={today} value={date} onChange={setDate} />
      <InTotalField value={inTotal} onChange={setInTotal} />
    </FormDialog>
  )
}

interface CostTypeDialogProps extends HomeDialogProps {
  costType: CostType
}

export function EditCostTypeDialog({ costType, onChange, onClose }: CostTypeDialogProps) {
  const { id } = costType
  const [name, setName] = useState(costType.name)
  const [inTotal, setInTotal] = useState(costType.in_total)

  return (
    <FormDialog
      title={costType.name}
      disabled={!name.trim()}
      onSubmit={() => onChange({ type: 'edit-type', id, name: name.trim(), in_total: inTotal })}
      onClose={onClose}
      footer={
        <DeleteButton
          title="Kosten löschen?"
          description={`„${costType.name}“ wird mit dem ganzen Verlauf für alle im Haushalt gelöscht.`}
          onConfirm={() => {
            onChange({ type: 'delete-type', id })
            onClose()
          }}
        />
      }
    >
      <TextField label="Name" value={name} onChange={setName} />
      <InTotalField value={inTotal} onChange={setInTotal} />
    </FormDialog>
  )
}

interface CostDialogProps extends CostTypeDialogProps {
  today: string
  onEditType: () => void
}

/** Always adds a new amount, the earlier ones stay as the history. */
export function CostDialog({ costType, today, onChange, onClose, onEditType }: CostDialogProps) {
  const [input, setInput] = useState('')
  const [date, setDate] = useState(today)
  const amount = parseEuros(input)
  const current = costHistory(costType).at(0)

  return (
    <FormDialog
      title={costType.name}
      disabled={amount == null || !date}
      onSubmit={() =>
        amount != null &&
        onChange({ type: 'add-cost', cost: { ...newRow(), type_id: costType.id, date, amount } })
      }
      onClose={onClose}
      footer={
        <Button type="button" variant="ghost" className="h-11" onClick={onEditType}>
          Umbenennen oder löschen
        </Button>
      }
    >
      <AmountField
        label="Betrag pro Monat in €"
        placeholder={current && `Bisher ${formatEuros(current.amount)}`}
        value={input}
        onChange={setInput}
      />
      <DateField label="Gilt ab" max={today} value={date} onChange={setDate} />
      {current && (
        <p className="text-sm text-muted-foreground">Der bisherige Wert bleibt im Verlauf.</p>
      )}
    </FormDialog>
  )
}

interface CostHistoryDialogProps extends CostTypeDialogProps {
  today: string
}

export function CostHistoryDialog({ costType, today, onChange, onClose }: CostHistoryDialogProps) {
  const label = costType.name
  const history = costHistory(costType)

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        aria-describedby={undefined}
        className="max-h-[85dvh] overflow-y-auto overscroll-contain"
      >
        <DialogHeader>
          <DialogTitle>{label} pro Monat</DialogTitle>
        </DialogHeader>
        {history.length > 0 ? (
          <CostChart label={label} history={history} today={today} />
        ) : (
          <p className="text-muted-foreground">Noch nicht eingetragen.</p>
        )}
        <ul className="divide-y border-t">
          {history.map(({ id, amount, date }) => (
            <li key={id} className="flex items-center gap-3">
              <span className="flex-1 text-base">{formatEuros(amount)}</span>
              <span className="text-muted-foreground">ab {formatLongDate(date)}</span>
              <Button
                variant="ghost"
                aria-label={`${formatEuros(amount)} ab ${formatLongDate(date)} löschen`}
                className="size-11 text-muted-foreground"
                onClick={() => onChange({ type: 'delete-cost', id })}
              >
                <Trash2 aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  )
}
