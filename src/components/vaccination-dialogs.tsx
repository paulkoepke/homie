import { useId, useState } from 'react'
import { DeleteButton } from '@/components/delete-button'
import { ErrorText } from '@/components/error-text'
import { DateField, FormDialog, TextField } from '@/components/form-dialog'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { formatLongDate } from '@/lib/dates'
import type { HealthChange } from '@/lib/health'
import { newRow } from '@/lib/new-row'
import { searchVaccines, type VaccineProduct } from '@/lib/vaccine-products'
import {
  combinations,
  diseaseLabels,
  diseaseName,
  diseases as allDiseases,
  type Vaccination,
  VACCINES_SOURCE,
  type VaccineStatus,
} from '@/lib/vaccines'

interface VaccinationDialogProps {
  /** Without one, a new vaccination is created. */
  vaccination?: Vaccination
  /** Filled in for a new one. */
  initial?: Partial<Vaccination>
  today: string
  onChange: (change: HealthChange) => void
  /** Called after saving a new one to add another from the same practice. */
  onAddNext?: (practice: string) => void
  onClose: () => void
}

/** A line in the vaccination card. */
export function VaccinationDialog({
  vaccination,
  initial,
  today,
  onChange,
  onAddNext,
  onClose,
}: VaccinationDialogProps) {
  const start = vaccination ?? initial
  const [date, setDate] = useState(start?.date ?? (onAddNext && initial ? '' : today))
  const [diseases, setDiseases] = useState<string[]>(start?.diseases ?? [])
  const [vaccine, setVaccine] = useState(start?.vaccine ?? '')
  const [batch, setBatch] = useState(start?.batch ?? '')
  const [practice, setPractice] = useState(start?.practice ?? '')
  const [nextDate, setNextDate] = useState(start?.next_date ?? '')

  const nextTooEarly = nextDate !== '' && nextDate <= date
  const disabled = !date || date > today || diseases.length === 0 || nextTooEarly

  const toggle = (disease: string) =>
    setDiseases(
      diseases.includes(disease)
        ? diseases.filter((other) => other !== disease)
        : [...diseases, disease],
    )

  const save = () =>
    onChange({
      type: 'save-vaccination',
      vaccination: {
        ...(vaccination ?? newRow()),
        date,
        diseases,
        vaccine: vaccine.trim(),
        batch: batch.trim(),
        practice: practice.trim(),
        next_date: nextDate || null,
      },
    })

  return (
    <FormDialog
      title={vaccination ? 'Impfung bearbeiten' : 'Impfung eintragen'}
      disabled={disabled}
      onSubmit={save}
      onClose={onClose}
      footer={
        vaccination ? (
          <DeleteButton
            title="Impfung löschen?"
            description={`Der Eintrag vom ${formatLongDate(vaccination.date)} wird aus deinem Impfpass gelöscht.`}
            onConfirm={() => {
              onChange({ type: 'delete-vaccination', id: vaccination.id })
              onClose()
            }}
          />
        ) : (
          onAddNext && (
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={disabled}
              onClick={() => {
                save()
                onAddNext(practice)
              }}
            >
              Speichern und nächste eintragen
            </Button>
          )
        )
      }
    >
      <VaccineField
        value={vaccine}
        onChange={setVaccine}
        onPick={(product) => {
          setVaccine(product.name)
          setDiseases(product.diseases)
        }}
      />
      <DateField label="Datum" max={today} value={date} onChange={setDate} />
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium">Gegen</legend>
        {!vaccination && (
          <div className="flex flex-wrap gap-2 border-b pb-3">
            {combinations.map((combination) => (
              <Button
                key={combination.label}
                type="button"
                variant="secondary"
                className="h-10"
                aria-label={combination.diseases.map(diseaseName).join(', ')}
                onClick={() => setDiseases(combination.diseases)}
              >
                {combination.label}
              </Button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {allDiseases.map((disease) => (
            <Button
              key={disease}
              type="button"
              variant={diseases.includes(disease) ? 'default' : 'outline'}
              className="h-10"
              aria-pressed={diseases.includes(disease)}
              onClick={() => toggle(disease)}
            >
              {diseaseLabels[disease]}
            </Button>
          ))}
        </div>
      </fieldset>
      <TextField label="Charge (optional)" value={batch} onChange={setBatch} />
      <TextField label="Praxis (optional)" value={practice} onChange={setPractice} />
      <div className="grid gap-2">
        <DateField
          label="Nächste Impfung am (optional)"
          min={date}
          value={nextDate}
          onChange={setNextDate}
        />
        {nextTooEarly ? (
          <ErrorText>Die nächste Impfung muss nach dieser liegen.</ErrorText>
        ) : (
          <p className="text-sm text-muted-foreground">
            Nur nötig, wenn die Praxis etwas anderes empfiehlt, oder für Impfungen wie FSME, die nicht für
            alle empfohlen sind.
          </p>
        )}
      </div>
    </FormDialog>
  )
}

interface VaccineFieldProps {
  value: string
  onChange: (name: string) => void
  onPick: (product: VaccineProduct) => void
}

/** Suggests known vaccines while typing. Any other name can be entered as well. */
function VaccineField({ value, onChange, onPick }: VaccineFieldProps) {
  const [isSearching, setIsSearching] = useState(false)
  const [isPicked, setIsPicked] = useState(false)
  const matches = isSearching ? searchVaccines(value).slice(0, 5) : []

  function pick(product: VaccineProduct) {
    setIsSearching(false)
    setIsPicked(true)
    onPick(product)
  }

  return (
    <div className="grid gap-2">
      <TextField
        label="Impfstoff (optional)"
        placeholder="Name im Impfpass, z. B. Comirnaty"
        hint={isPicked && 'Bitte die markierten Krankheiten mit dem Impfpass vergleichen.'}
        value={value}
        onChange={(name) => {
          setIsSearching(true)
          onChange(name)
        }}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || matches.length === 0) return
          // Enter must not submit the surrounding form.
          event.preventDefault()
          pick(matches[0])
        }}
      />
      {matches.length > 0 && (
        <ul aria-label="Vorschläge" className="divide-y rounded-lg border">
          {matches.map((product) => (
            <li key={product.name}>
              <button
                type="button"
                className="min-h-11 w-full px-3 py-2 text-left"
                onClick={() => pick(product)}
              >
                {product.name}
                <span className="block text-sm text-muted-foreground">
                  {product.diseases.map(diseaseName).join(', ')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

interface VaccineDialogProps {
  status: VaccineStatus
  onChange: (change: HealthChange) => void
  /** Opens the form for a new entry. */
  onAdd: () => void
  onClose: () => void
}

/** Explains a recommendation, with what can be set for it. */
export function VaccineDialog({ status, onChange, onAdd, onClose }: VaccineDialogProps) {
  const { disease, rule, count, last } = status
  const setting = status.setting ?? { disease, complete: false, hidden: false }
  const id = useId()
  const save = (change: Partial<typeof setting>) =>
    onChange({ type: 'save-setting', setting: { ...setting, ...change } })

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{diseaseName(disease)}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-2 text-sm text-muted-foreground">
          <p>
            {rule?.description ?? 'Nicht für alle empfohlen. Das Datum stammt aus deinem Eintrag.'}{' '}
            {rule && (
              <a href={VACCINES_SOURCE} target="_blank" rel="noreferrer" className="underline">
                Quelle
              </a>
            )}
          </p>
          <p>
            {last
              ? `${count} ${count === 1 ? 'Eintrag' : 'Einträge'}, zuletzt am ${formatLongDate(last.date)}.`
              : 'Noch kein Eintrag.'}
          </p>
        </div>
        {rule?.confirm && (
          <div className="flex min-h-11 items-center justify-between gap-3">
            <Label htmlFor={id}>{rule.confirm}</Label>
            <Switch
              id={id}
              checked={setting.complete}
              onCheckedChange={(complete) => save({ complete })}
            />
          </div>
        )}
        <Button className="h-11 text-base" onClick={onAdd}>
          Impfung eintragen
        </Button>
        <Button
          variant="outline"
          className="h-11"
          onClick={() => {
            save({ hidden: !setting.hidden })
            onClose()
          }}
        >
          {setting.hidden ? 'Wieder anzeigen' : 'Ausblenden'}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
