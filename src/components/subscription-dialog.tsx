import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { DeleteButton } from '@/components/delete-button'
import { ErrorText } from '@/components/error-text'
import { DateField, FormDialog, TextField } from '@/components/form-dialog'
import { AmountField } from '@/components/home-dialogs'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { formatLongDate, latestFirst, type RepeatUnit } from '@/lib/dates'
import { formatEuros, parseEuros } from '@/lib/euros'
import { newRow } from '@/lib/new-row'
import {
  applySubscriptionChange,
  nextCancellation,
  noticeUnitLabel,
  priceOn,
  type Subscription,
  type SubscriptionChange,
} from '@/lib/subscription'

const noticeUnits: RepeatUnit[] = ['day', 'week', 'month']
const renewalOptions = [1, 3, 6, 12, 24]

/** Undefined for anything but a whole number in the range. */
function parseCount(input: string, min: number, max: number): number | undefined {
  const count = /^\d{1,3}$/.test(input.trim()) ? Number(input) : NaN
  return count >= min && count <= max ? count : undefined
}

interface SubscriptionDialogProps {
  /** Without one, a new subscription is created. */
  subscription?: Subscription
  today: string
  onChange: (change: SubscriptionChange) => void
  onClose: () => void
}

export function SubscriptionDialog({
  subscription,
  today,
  onChange,
  onClose,
}: SubscriptionDialogProps) {
  const prices = latestFirst(subscription?.subscription_prices ?? [])
  const currentPrice = subscription && priceOn(subscription, today)
  const [name, setName] = useState(subscription?.name ?? '')
  const [amountInput, setAmountInput] = useState(
    currentPrice === undefined ? '' : formatEuros(currentPrice),
  )
  const [priceDate, setPriceDate] = useState(today)
  const [startDate, setStartDate] = useState(subscription?.start_date ?? today)
  const [noticeInput, setNoticeInput] = useState(String(subscription?.notice_count ?? 1))
  const [noticeUnit, setNoticeUnit] = useState<RepeatUnit>(subscription?.notice_unit ?? 'month')
  const [termInput, setTermInput] = useState(subscription?.term_months?.toString() ?? '')
  const [renewal, setRenewal] = useState(subscription?.renewal_months ?? 1)
  const [endDate, setEndDate] = useState(subscription?.end_date ?? '')

  const amount = parseEuros(amountInput)
  const notice = parseCount(noticeInput, 0, 999)
  const term = termInput.trim() === '' ? null : parseCount(termInput, 1, 120)
  const priceChanged = subscription !== undefined && amount != null && amount !== currentPrice
  const endsTooEarly = endDate !== '' && endDate < startDate
  const terms =
    startDate && notice !== undefined && term !== undefined
      ? {
          start_date: startDate,
          notice_count: notice,
          notice_unit: noticeUnit,
          term_months: term,
          renewal_months: renewal,
        }
      : undefined
  const cancellation = terms && nextCancellation(terms, today)

  function save() {
    if (!terms || amount == null) return
    const { subscription_prices: _, ...row } = subscription ?? { ...newRow(), subscription_prices: [] }
    const date = subscription ? priceDate : startDate
    // On the same day it corrects the price instead of adding another one.
    const known = prices.find((price) => price.date === date) ?? newRow()
    onChange({
      type: 'save',
      subscription: { ...row, ...terms, name: name.trim(), end_date: endDate || null },
      price:
        !subscription || priceChanged
          ? { ...known, subscription_id: row.id, date, amount }
          : undefined,
    })
  }

  function deletePrice(id: string) {
    if (!subscription) return
    const change = { type: 'delete-price', id } as const
    onChange(change)
    // Otherwise the deleted price would stay in the field and be saved again.
    const [left] = applySubscriptionChange([subscription], change)
    setAmountInput(formatEuros(priceOn(left, today)))
  }

  return (
    <FormDialog
      title={subscription ? 'Abo bearbeiten' : 'Neues Abo'}
      disabled={
        !name.trim() || amount == null || !terms || endsTooEarly || (priceChanged && !priceDate)
      }
      onSubmit={save}
      onClose={onClose}
      footer={
        subscription && (
          <DeleteButton
            title="Abo löschen?"
            description={`„${subscription.name}“ wird mit allen Beträgen für alle im Haushalt gelöscht. Wenn es nur gekündigt ist, trag stattdessen „Gekündigt zum“ ein.`}
            onConfirm={() => {
              onChange({ type: 'delete', id: subscription.id })
              onClose()
            }}
          />
        )
      }
    >
      <TextField label="Name" placeholder="z. B. Netflix" value={name} onChange={setName} />
      <AmountField label="Betrag pro Monat in €" value={amountInput} onChange={setAmountInput} />
      {priceChanged && (
        <div className="grid gap-2">
          <DateField label="Neuer Betrag gilt ab" value={priceDate} onChange={setPriceDate} />
          <p className="text-sm text-muted-foreground">
            Davor zählt weiter der alte Betrag. Um einen Tippfehler zu korrigieren, wähle das Datum
            des falschen Betrags{prices.length === 1 && ` (${formatLongDate(prices[0].date)})`}.
          </p>
        </div>
      )}
      {subscription && prices.length > 1 && (
        <div>
          <p className="text-sm font-medium">Beträge</p>
          <ul className="divide-y">
            {prices.map(({ id, amount, date }) => (
              <li key={id} className="flex items-center gap-3">
                <span className="flex-1">{formatEuros(amount)}</span>
                <span className="text-sm text-muted-foreground">ab {formatLongDate(date)}</span>
                <Button
                  type="button"
                  variant="ghost"
                  aria-label={`${formatEuros(amount)} ab ${formatLongDate(date)} löschen`}
                  className="size-11 text-muted-foreground"
                  onClick={() => deletePrice(id)}
                >
                  <Trash2 aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <DateField label="Beginn (erste Zahlung)" value={startDate} onChange={setStartDate} />
      <div className="grid gap-2">
        <Label htmlFor="notice">Kündigungsfrist</Label>
        <div className="grid grid-cols-2 gap-2">
          <Input
            id="notice"
            inputMode="numeric"
            autoComplete="off"
            aria-invalid={notice === undefined}
            value={noticeInput}
            onChange={(event) => setNoticeInput(event.target.value)}
          />
          <NativeSelect
            aria-label="Einheit der Kündigungsfrist"
            className="w-full"
            value={noticeUnit}
            onChange={(event) => setNoticeUnit(event.target.value as RepeatUnit)}
          >
            {noticeUnits.map((unit) => (
              <NativeSelectOption key={unit} value={unit}>
                {noticeUnitLabel(notice ?? 0, unit)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        {notice === undefined && <ErrorText>Bitte gib eine ganze Zahl ein, 0 für keine.</ErrorText>}
      </div>
      <TextField
        label="Mindestlaufzeit in Monaten (optional)"
        placeholder="z. B. 24"
        inputMode="numeric"
        aria-invalid={term === undefined}
        value={termInput}
        onChange={setTermInput}
      />
      {term === undefined && <ErrorText>Bitte gib 1 bis 120 Monate ein.</ErrorText>}
      <div className="grid gap-2">
        <Label htmlFor="renewal">Verlängert sich {term ? 'danach ' : ''}um</Label>
        <NativeSelect
          id="renewal"
          className="w-full"
          value={renewal}
          onChange={(event) => setRenewal(Number(event.target.value))}
        >
          {renewalOptions.map((months) => (
            <NativeSelectOption key={months} value={months}>
              {months} {noticeUnitLabel(months, 'month')}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        {cancellation && !endDate && (
          <p className="text-sm text-muted-foreground">
            Kündbar zum {formatLongDate(cancellation.end)}, spätestens am{' '}
            {formatLongDate(cancellation.deadline)}.
          </p>
        )}
      </div>
      <div className="grid gap-2">
        <DateField
          label="Gekündigt zum (optional)"
          min={startDate}
          value={endDate}
          onChange={setEndDate}
        />
        {endsTooEarly && <ErrorText>Das Ende liegt vor dem Beginn.</ErrorText>}
      </div>
    </FormDialog>
  )
}
