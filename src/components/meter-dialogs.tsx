import { type ReactNode, useId, useState } from 'react'
import { DeleteButton } from '@/components/delete-button'
import { ErrorText } from '@/components/error-text'
import { DateField, FormDialog, TextField } from '@/components/form-dialog'
import { PushHint } from '@/components/push-hint'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Switch } from '@/components/ui/switch'
import { formatLongDate } from '@/lib/dates'
import { hasPush } from '@/lib/features'
import {
  continuesAt,
  formatNumber,
  formatReading,
  isHeating,
  kindLabels,
  kindUnits,
  type Meter,
  type MeterChange,
  type MeterKind,
  meterKinds,
  type MeterReading,
  parseNumber,
  priceUnit,
  sortReadings,
} from '@/lib/meter'
import { newRow } from '@/lib/new-row'

/** The usual flat rate for heating that also makes the hot water. */
const HOT_WATER_SHARE = 18

interface DialogProps {
  onChange: (change: MeterChange) => void
  onClose: () => void
}

interface SwitchFieldProps {
  label: string
  hint?: ReactNode
  value: boolean
  onChange: (value: boolean) => void
}

function SwitchField({ label, hint, value, onChange }: SwitchFieldProps) {
  const id = useId()
  return (
    <div className="grid gap-1">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <Label htmlFor={id}>{label}</Label>
        <Switch id={id} checked={value} onCheckedChange={onChange} />
      </div>
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
    </div>
  )
}

/** Undefined for anything invalid or out of range, null for empty input. */
function parseWithin(input: string, min: number, max: number) {
  const value = parseNumber(input, false)
  return value != null && (value < min || value > max) ? undefined : value
}

interface MeterDialogProps extends DialogProps {
  /** Without one, a new meter is created. */
  meter?: Meter
  onSaved?: (id: string) => void
  onDeleted?: () => void
}

export function MeterDialog({ meter, onChange, onClose, onSaved, onDeleted }: MeterDialogProps) {
  const id = useId()
  const [kind, setKind] = useState<MeterKind>(meter?.kind ?? 'electricity')
  const [name, setName] = useState(meter?.name ?? '')
  const [unit, setUnit] = useState(meter?.unit ?? kindUnits.electricity[0])
  const [number, setNumber] = useState(meter?.number ?? '')
  const [seasonal, setSeasonal] = useState(meter?.seasonal ?? false)
  const [hasHotWater, setHasHotWater] = useState((meter?.even_share ?? 0) > 0)
  const [shareInput, setShareInput] = useState(String(meter?.even_share || HOT_WATER_SHARE))
  const [calorificInput, setCalorificInput] = useState(formatNumber(meter?.calorific_value ?? null))
  const [stateInput, setStateInput] = useState(formatNumber(meter?.state_number ?? null))
  // Prices per kWh are in cents, as on the bill.
  const priceFactor = priceUnit({ kind, unit }) === 'kWh' ? 100 : 1
  const [priceInput, setPriceInput] = useState(
    formatNumber(
      meter?.unit_price == null ? null : Number((meter.unit_price * priceFactor).toFixed(4)),
    ),
  )
  const [baseInput, setBaseInput] = useState(formatNumber(meter?.base_price ?? null))
  const [installmentInput, setInstallmentInput] = useState(formatNumber(meter?.installment ?? null))
  const [billingStart, setBillingStart] = useState(meter?.billing_start ?? '')
  const [remindDay, setRemindDay] = useState(meter?.remind_day ?? null)

  const isWater = kind === 'water' || kind === 'hot_water'
  const units = kindUnits[kind]
  const share = parseWithin(shareInput, 1, 99)
  const calorificValue = parseWithin(calorificInput, 5, 15)
  const stateNumber = parseWithin(stateInput, 0.5, 1.5)
  const price = parseWithin(priceInput, 0, 99_999)
  const basePrice = parseWithin(baseInput, 0, 99_999)
  const installment = parseWithin(installmentInput, 0, 99_999)
  const validShare = share != null && Number.isInteger(share)

  function changeKind(next: MeterKind) {
    setKind(next)
    setUnit(kindUnits[next].at(0) ?? '')
    setSeasonal(isHeating(next))
  }

  function save() {
    if (
      calorificValue === undefined ||
      stateNumber === undefined ||
      price === undefined ||
      basePrice === undefined ||
      installment === undefined
    ) {
      return
    }
    const { meter_readings: _, ...row } = meter ?? { ...newRow(), meter_readings: [] }
    onChange({
      type: 'save',
      meter: {
        ...row,
        name: name.trim() || kindLabels[kind],
        kind,
        unit: unit.trim(),
        number: number.trim(),
        seasonal: seasonal && !isWater,
        even_share: seasonal && !isWater && hasHotWater && validShare ? share : 0,
        calorific_value: kind === 'gas' ? calorificValue : null,
        state_number: kind === 'gas' ? stateNumber : null,
        unit_price: price === null ? null : Number((price / priceFactor).toFixed(6)),
        base_price: basePrice,
        installment,
        billing_start: billingStart || null,
        remind_day: remindDay,
      },
    })
    onSaved?.(row.id)
  }

  return (
    <FormDialog
      title={meter ? 'Zähler bearbeiten' : 'Neuer Zähler'}
      disabled={
        !unit.trim() ||
        (seasonal && !isWater && hasHotWater && !validShare) ||
        (kind === 'gas' && (calorificValue === undefined || stateNumber === undefined)) ||
        [price, basePrice, installment].includes(undefined)
      }
      onSubmit={save}
      onClose={onClose}
      footer={
        meter && (
          <DeleteButton
            title="Zähler löschen?"
            description={`„${meter.name}“ wird mit allen Ablesungen für alle im Haushalt gelöscht. Wenn nur ein neuer Zähler eingebaut wurde, trag stattdessen unter „Stand eintragen“ den Wechsel ein.`}
            onConfirm={() => {
              onChange({ type: 'delete', id: meter.id })
              onClose()
              onDeleted?.()
            }}
          />
        )
      }
    >
      <div className="grid gap-2">
        <Label htmlFor={`${id}-kind`}>Art</Label>
        <NativeSelect
          id={`${id}-kind`}
          className="w-full"
          value={kind}
          onChange={(event) => changeKind(event.target.value as MeterKind)}
        >
          {meterKinds.map((value) => (
            <NativeSelectOption key={value} value={value}>
              {kindLabels[value]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <TextField
        label="Name (optional)"
        placeholder={kindLabels[kind]}
        value={name}
        onChange={setName}
      />
      {units.length === 0 && (
        <TextField
          label="Einheit"
          placeholder="z. B. Liter"
          maxLength={20}
          value={unit}
          onChange={setUnit}
        />
      )}
      {units.length > 1 && (
        <div className="grid gap-2">
          <Label htmlFor={`${id}-unit`}>Einheit auf dem Zähler</Label>
          <NativeSelect
            id={`${id}-unit`}
            className="w-full"
            value={unit}
            onChange={(event) => setUnit(event.target.value)}
          >
            {units.map((value) => (
              <NativeSelectOption key={value} value={value}>
                {value}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      )}
      <TextField
        label="Zählernummer (optional)"
        autoCapitalize="characters"
        value={number}
        onChange={setNumber}
      />

      {!isWater && (
        <SwitchField
          label="Im Winter mehr Verbrauch"
          hint={
            kind === 'electricity'
              ? 'Nur einschalten, wenn ihr mit Strom heizt, zum Beispiel mit einer Wärmepumpe.'
              : 'Verteilt den Verbrauch beim Hochrechnen nach Gradtagszahlen, wie bei Heizkosten üblich.'
          }
          value={seasonal}
          onChange={setSeasonal}
        />
      )}
      {seasonal && !isWater && (
        <>
          <SwitchField
            label="Auch für warmes Wasser"
            hint="Dieser Teil bleibt das ganze Jahr gleich."
            value={hasHotWater}
            onChange={setHasHotWater}
          />
          {hasHotWater && (
            <>
              <TextField
                label="Anteil für warmes Wasser in %"
                inputMode="numeric"
                aria-invalid={!validShare}
                value={shareInput}
                onChange={setShareInput}
              />
              {!validShare && <ErrorText>Bitte gib eine ganze Zahl von 1 bis 99 ein.</ErrorText>}
            </>
          )}
        </>
      )}

      <GroupTitle>Kosten (optional)</GroupTitle>
      {kind === 'gas' && (
        <>
          <p className="text-sm text-muted-foreground">
            Gas wird in kWh abgerechnet. Die zwei Werte zum Umrechnen stehen auf der Rechnung, ohne sie
            bleibt es bei m³ und ohne Kosten.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <TextField
              label="Brennwert"
              placeholder="z. B. 11,234"
              inputMode="decimal"
              aria-invalid={calorificValue === undefined}
              value={calorificInput}
              onChange={setCalorificInput}
            />
            <TextField
              label="Zustandszahl"
              placeholder="z. B. 0,9567"
              inputMode="decimal"
              aria-invalid={stateNumber === undefined}
              value={stateInput}
              onChange={setStateInput}
            />
          </div>
          {calorificValue === undefined && (
            <ErrorText>Der Brennwert liegt zwischen 5 und 15, meist um 11.</ErrorText>
          )}
          {stateNumber === undefined && (
            <ErrorText>Die Zustandszahl liegt zwischen 0,5 und 1,5, meist knapp unter 1.</ErrorText>
          )}
        </>
      )}
      <PriceField
        label={`Preis in ${priceFactor === 100 ? 'Cent' : '€'} pro ${priceUnit({ kind, unit }) || 'Einheit'}`}
        placeholder={priceFactor === 100 ? 'z. B. 31,5' : 'z. B. 4,20'}
        value={priceInput}
        invalid={price === undefined}
        onChange={setPriceInput}
      />
      <PriceField
        label="Grundpreis in € pro Monat"
        placeholder="z. B. 12,90"
        value={baseInput}
        invalid={basePrice === undefined}
        onChange={setBaseInput}
      />
      <PriceField
        label="Abschlag in € pro Monat"
        placeholder="z. B. 85"
        value={installmentInput}
        invalid={installment === undefined}
        onChange={setInstallmentInput}
      />
      <div className="grid gap-2">
        <DateField label="Beginn der Abrechnung" value={billingStart} onChange={setBillingStart} />
        <p className="text-sm text-muted-foreground">
          Der erste Tag auf der letzten Rechnung, gilt dann jedes Jahr. Ohne Angabe ab dem 1. Januar.
        </p>
      </div>

      {hasPush && (
        <>
          <GroupTitle>Erinnerung</GroupTitle>
          <div className="grid gap-2">
            <Label htmlFor={`${id}-remind`}>Ans Ablesen erinnern</Label>
            <NativeSelect
              id={`${id}-remind`}
              className="w-full"
              value={remindDay ?? ''}
              onChange={({ target }) => setRemindDay(target.value === '' ? null : Number(target.value))}
            >
              <NativeSelectOption value="">Nie</NativeSelectOption>
              {Array.from({ length: 28 }, (_, index) => index + 1).map((day) => (
                <NativeSelectOption key={day} value={day}>
                  Am {day}. jedes Monats um 9 Uhr
                </NativeSelectOption>
              ))}
            </NativeSelect>
            {remindDay !== null && <PushHint />}
          </div>
        </>
      )}
    </FormDialog>
  )
}

interface PriceFieldProps {
  label: string
  placeholder: string
  value: string
  invalid: boolean
  onChange: (value: string) => void
}

function PriceField({ label, placeholder, value, invalid, onChange }: PriceFieldProps) {
  return (
    <div className="grid gap-2">
      <TextField
        label={label}
        placeholder={placeholder}
        inputMode="decimal"
        aria-invalid={invalid}
        value={value}
        onChange={onChange}
      />
      {invalid && <ErrorText>Bitte gib eine Zahl ein, zum Beispiel 12,90.</ErrorText>}
    </div>
  )
}

function GroupTitle({ children }: { children: ReactNode }) {
  return <h3 className="mt-2 border-t pt-4 font-bold text-primary">{children}</h3>
}

interface ReadingDialogProps extends DialogProps {
  meter: Meter
  /** Without one, a new reading is added. */
  reading?: MeterReading
  today: string
}

export function ReadingDialog({ meter, reading, today, onChange, onClose }: ReadingDialogProps) {
  const [date, setDate] = useState(reading?.date ?? today)
  const [valueInput, setValueInput] = useState(formatNumber(reading?.value ?? null))
  const [isExchange, setIsExchange] = useState(reading?.new_start != null)
  const [startInput, setStartInput] = useState(formatNumber(reading?.new_start ?? 0))

  const others = sortReadings(meter.meter_readings.filter(({ id }) => id !== reading?.id))
  const sameDay = others.find((other) => other.date === date)
  const previous = others.findLast((other) => other.date < date)
  const next = others.find((other) => other.date > date)

  const value = parseNumber(valueInput)
  const newStart = isExchange ? parseNumber(startInput) : null
  const isTooLow = value != null && previous !== undefined && value < continuesAt(previous)
  const end = isExchange ? newStart : value
  const isTooHigh = end != null && next !== undefined && end > next.value

  return (
    <FormDialog
      title={reading ? 'Ablesung bearbeiten' : `${meter.name}: Stand eintragen`}
      disabled={
        !date ||
        date > today ||
        value == null ||
        (isExchange && newStart == null) ||
        isTooLow ||
        isTooHigh ||
        (reading !== undefined && sameDay !== undefined)
      }
      onSubmit={() => {
        if (value == null || newStart === undefined) return
        onChange({
          type: 'save-reading',
          reading: {
            ...(reading ?? sameDay ?? { ...newRow(), meter_id: meter.id }),
            date,
            value,
            new_start: newStart,
          },
        })
      }}
      onClose={onClose}
      footer={
        reading && (
          <DeleteButton
            title="Ablesung löschen?"
            description={`Der Stand vom ${formatLongDate(reading.date)} wird für alle im Haushalt gelöscht.`}
            onConfirm={() => {
              onChange({ type: 'delete-reading', id: reading.id })
              onClose()
            }}
          />
        )
      }
    >
      <div className="grid gap-2">
        <TextField
          label={`${isExchange ? 'Letzter Stand des alten Zählers' : 'Zählerstand'} in ${meter.unit}`}
          inputMode="decimal"
          className="h-12 text-xl md:text-xl"
          aria-invalid={value === undefined || isTooLow}
          value={valueInput}
          onChange={setValueInput}
        />
        {value === undefined && (
          <ErrorText>Bitte gib den Stand als Zahl ein, zum Beispiel 12345,6.</ErrorText>
        )}
        {previous && !isTooLow && (
          <p className="text-sm text-muted-foreground">
            Am {formatLongDate(previous.date)} waren es{' '}
            {formatReading(continuesAt(previous), meter.unit)}
            {value != null &&
              `, also ${formatReading(Number((value - continuesAt(previous)).toFixed(3)), meter.unit)} mehr`}
            .
          </p>
        )}
        {isTooLow && (
          <ErrorText>
            {`Am ${formatLongDate(previous.date)} waren es schon ${formatReading(continuesAt(previous), meter.unit)}. Vertippt?${isExchange ? '' : ' Wenn der Zähler gewechselt wurde, schalte das unten ein.'}`}
          </ErrorText>
        )}
        {isTooHigh && (
          <ErrorText>
            {`Am ${formatLongDate(next.date)} waren es erst ${formatReading(next.value, meter.unit)}.`}
          </ErrorText>
        )}
      </div>
      <div className="grid gap-2">
        <DateField
          label={isExchange ? 'Gewechselt am' : 'Abgelesen am'}
          max={today}
          value={date}
          onChange={setDate}
        />
        {sameDay &&
          (reading ? (
            <ErrorText>Für diesen Tag gibt es schon eine andere Ablesung.</ErrorText>
          ) : (
            <p className="text-sm text-muted-foreground">
              Ersetzt den Stand von diesem Tag ({formatReading(sameDay.value, meter.unit)}).
            </p>
          ))}
      </div>
      {(previous || isExchange) && (
        <SwitchField
          label="Zähler wurde gewechselt"
          hint={
            isExchange
              ? 'Beide Stände stehen meist auf dem Zettel vom Wechsel. Den aktuellen Stand des neuen Zählers trägst du danach ganz normal ein.'
              : undefined
          }
          value={isExchange}
          onChange={setIsExchange}
        />
      )}
      {isExchange && (
        <TextField
          label={`Erster Stand des neuen Zählers in ${meter.unit}`}
          inputMode="decimal"
          aria-invalid={newStart == null || isTooHigh}
          value={startInput}
          onChange={setStartInput}
        />
      )}
    </FormDialog>
  )
}
