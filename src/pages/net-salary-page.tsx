import { useQuery } from '@tanstack/react-query'
import { type ReactNode, useState } from 'react'
import { ErrorText } from '@/components/error-text'
import { FactSection } from '@/components/fact-section'
import { TextField } from '@/components/form-dialog'
import { PageHeader } from '@/components/page-header'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Switch } from '@/components/ui/switch'
import { formatEuros, parseEuros } from '@/lib/euros'
import { type GermanState, germanStates, stateLabels } from '@/lib/holidays'
import { homeQuery } from '@/lib/homes'
import {
  AVERAGE_EXTRA_RATE,
  type Children,
  isMiniJob,
  MINI_JOB_LIMIT,
  netSalary,
  type Salary,
  SALARY_YEAR,
} from '@/lib/net-salary'
import { cn } from '@/lib/utils'
import type { TaxClass } from '@/lib/wage-tax'

const taxClasses: [TaxClass, string][] = [
  [1, 'I – ledig, getrennt'],
  [2, 'II – alleinerziehend'],
  [3, 'III – verheiratet, Partner in V'],
  [4, 'IV – verheiratet'],
  [5, 'V – verheiratet, Partner in III'],
  [6, 'VI – Zweitjob'],
]
const childrenOptions: [Children, string][] = [
  ['none', 'Keine'],
  ['none-young', 'Keine, ich bin unter 23'],
  ['1', '1, oder alle über 25'],
  ['2', '2'],
  ['3', '3'],
  ['4', '4'],
  ['5', '5 oder mehr'],
]
/** In tenths. */
const childAllowanceOptions = Array.from({ length: 13 }, (_, index) => index * 5)

const formatPercent = (hundredths: number) =>
  (hundredths / 100).toLocaleString('de-DE', { minimumFractionDigits: 1 })

/** Cents from the input. Null if it is empty, undefined if it is invalid. */
function parseCents(input: string): number | null | undefined {
  const amount = parseEuros(input)
  return amount == null ? amount : Math.round(amount * 100)
}

/** Everything is calculated on the device, and nothing that is typed in is stored. */
export function NetSalaryPage() {
  const home = useQuery(homeQuery)
  const [grossInput, setGrossInput] = useState('')
  const [period, setPeriod] = useState<'month' | 'year'>('month')
  const [taxClass, setTaxClass] = useState<TaxClass>(1)
  const [factorInput, setFactorInput] = useState('')
  const [chosenState, setChosenState] = useState<GermanState>()
  const [children, setChildren] = useState<Children>('none')
  const [childAllowances, setChildAllowances] = useState(0)
  const [churchTax, setChurchTax] = useState(false)
  const [isPrivate, setIsPrivate] = useState(false)
  const [extraRateInput, setExtraRateInput] = useState(formatPercent(AVERAGE_EXTRA_RATE))
  const [privateInput, setPrivateInput] = useState('')
  const [hasPension, setHasPension] = useState(true)
  const [taxFreeInput, setTaxFreeInput] = useState('')

  const state = chosenState ?? home.data?.state ?? 'NW'
  const grossCents = parseCents(grossInput)
  const gross = grossCents && period === 'year' ? Math.round(grossCents / 12) : grossCents
  const taxFree = parseCents(taxFreeInput)
  const privatePrice = parseCents(privateInput)
  // Hundredths of a percent, read like an amount of money.
  const extraRate = parseCents(extraRateInput) ?? undefined
  const isRateValid = extraRate !== undefined && extraRate <= 10_00
  const factor = parseFactor(factorInput)

  const isValid =
    taxFree !== undefined &&
    factor !== undefined &&
    (isPrivate ? privatePrice !== undefined : isRateValid)
  const salary =
    gross && isValid
      ? netSalary({
          gross,
          taxClass,
          factor,
          state,
          children,
          childAllowances: taxClass <= 4 ? childAllowances : 0,
          churchTax,
          taxFree: taxFree ?? 0,
          hasPension,
          health: isPrivate ? { privatePrice: privatePrice ?? 0 } : { extraRate: extraRate ?? 0 },
        })
      : undefined

  return (
    <>
      <PageHeader title="Brutto-Netto" />
      <div className="grid gap-6">
        <div className="grid gap-4">
          <div className="grid grid-cols-[1fr_auto] items-end gap-2">
            <TextField
              label="Brutto in €"
              inputMode="decimal"
              placeholder="z. B. 3.500"
              aria-invalid={grossCents === undefined}
              value={grossInput}
              onChange={setGrossInput}
            />
            <NativeSelect
              aria-label="Zeitraum"
              value={period}
              onChange={(event) => setPeriod(event.target.value as 'month' | 'year')}
            >
              <NativeSelectOption value="month">im Monat</NativeSelectOption>
              <NativeSelectOption value="year">im Jahr</NativeSelectOption>
            </NativeSelect>
          </div>
          {grossCents === undefined && (
            <ErrorText>Bitte gib den Betrag als Zahl ein, zum Beispiel 3500.</ErrorText>
          )}
          <SelectField
            id="tax-class"
            label="Steuerklasse"
            value={taxClass}
            onChange={(value) => setTaxClass(Number(value) as TaxClass)}
            options={taxClasses}
          />
          {taxClass === 4 && (
            <TextField
              label="Faktor (optional)"
              inputMode="decimal"
              placeholder="z. B. 0,935"
              hint="Nur wenn ihr das Faktorverfahren beantragt habt."
              aria-invalid={factor === undefined}
              value={factorInput}
              onChange={setFactorInput}
            />
          )}
          <SelectField
            id="state"
            label="Bundesland"
            value={state}
            onChange={(value) => setChosenState(value as GermanState)}
            options={germanStates.map((value) => [value, stateLabels[value]])}
          />
          <SelectField
            id="children"
            label="Kinder unter 25"
            value={children}
            onChange={(value) => setChildren(value as Children)}
            options={childrenOptions}
          />
          {taxClass <= 4 && (
            <SelectField
              id="child-allowances"
              label="Kinderfreibeträge"
              value={childAllowances}
              onChange={(value) => setChildAllowances(Number(value))}
              options={childAllowanceOptions.map((tenths) => [
                tenths,
                (tenths / 10).toLocaleString('de-DE'),
              ])}
            />
          )}
          <SwitchField
            id="church-tax"
            label="Kirchensteuer"
            checked={churchTax}
            onChange={setChurchTax}
          />
          <details className="rounded-xl border bg-card px-4 [&[open]]:pb-4">
            <summary className="flex min-h-11 cursor-pointer items-center font-medium">
              Versicherung und Freibetrag
            </summary>
            <div className="grid gap-4 pt-2">
              <SwitchField
                id="private"
                label="Privat krankenversichert"
                checked={isPrivate}
                onChange={setIsPrivate}
              />
              {isPrivate ? (
                <TextField
                  label="Beitrag pro Monat in €"
                  inputMode="decimal"
                  hint="Mit Pflegeversicherung und ohne den Zuschuss abzuziehen. Der Arbeitgeber übernimmt die Hälfte bis zum Höchstbetrag."
                  aria-invalid={privatePrice === undefined}
                  value={privateInput}
                  onChange={setPrivateInput}
                />
              ) : (
                <TextField
                  label="Zusatzbeitrag der Krankenkasse in %"
                  inputMode="decimal"
                  hint={`Im Durchschnitt ${formatPercent(AVERAGE_EXTRA_RATE)} %. Der genaue Satz steht bei deiner Kasse.`}
                  aria-invalid={!isRateValid}
                  value={extraRateInput}
                  onChange={setExtraRateInput}
                />
              )}
              <SwitchField
                id="pension"
                label="Renten- und Arbeitslosenversicherung"
                checked={hasPension}
                onChange={setHasPension}
              />
              <TextField
                label="Freibetrag pro Monat in €"
                inputMode="decimal"
                hint="Nur was das Finanzamt eingetragen hat, z. B. für den Arbeitsweg. Der Grundfreibetrag ist schon dabei."
                aria-invalid={taxFree === undefined}
                value={taxFreeInput}
                onChange={setTaxFreeInput}
              />
            </div>
          </details>
          {!isValid && <ErrorText>Bitte prüfe die rot markierten Felder.</ErrorText>}
        </div>
        {salary && <Result {...salary} />}
        <p className="text-sm text-muted-foreground">
          Beiträge für {SALARY_YEAR}, Lohnsteuer nach den Regeln von 2026: Die gelten auch{' '}
          {SALARY_YEAR}, bis die Steuerreform beschlossen ist. Ohne Einmalzahlungen wie
          Weihnachtsgeld und ohne Gewähr. Deine Eingaben werden nicht gespeichert.
        </p>
      </div>
    </>
  )
}

/** In thousandths. 1000 if it is empty, undefined if it is invalid. */
function parseFactor(input: string): number | undefined {
  const text = input.trim().replace(',', '.')
  if (text === '') return 1000
  return /^(0\.\d{1,3}|1(\.0{1,3})?)$/.test(text) ? Math.round(Number(text) * 1000) : undefined
}

function Result({ month, year }: { month: Salary; year: Salary }) {
  const rows = (entries: [label: string, value: (salary: Salary) => number][]) =>
    entries.map(([label, value]) => (
      <Row key={label} label={label} month={value(month)} year={value(year)} />
    ))

  return (
    <>
      <section aria-live="polite" className="rounded-xl bg-secondary px-4 py-3 text-secondary-foreground">
        <p className="text-sm">Netto im Monat</p>
        <p className="font-heading text-3xl font-medium">{euros(month.net)}</p>
        <p className="text-sm">{euros(year.net)} im Jahr</p>
      </section>
      {isMiniJob(month.gross) && (
        <p className="text-sm text-muted-foreground">
          Bis {euros(MINI_JOB_LIMIT)} ist es ein Minijob, hier ohne Abzüge gerechnet. Ohne Befreiung
          von der Rentenversicherung gehen noch 3,6 % ab.
        </p>
      )}
      <FactSection title="Abzüge">
        <Table>
          <Row label="Brutto" month={month.gross} year={year.gross} strong />
          {rows([
            ['Lohnsteuer', (salary) => salary.incomeTax],
            ['Solidaritätszuschlag', (salary) => salary.solidarity],
            ['Kirchensteuer', (salary) => salary.churchTax],
          ])}
          <Row label="Steuern" month={month.taxes} year={year.taxes} strong />
          {rows([
            ['Rente', (salary) => salary.employee.pension],
            ['Arbeitslosigkeit', (salary) => salary.employee.unemployment],
            ['Krankenkasse', (salary) => salary.employee.health],
            ['Pflege', (salary) => salary.employee.care],
          ])}
          <Row label="Sozialabgaben" month={month.contributions} year={year.contributions} strong />
          <Row label="Netto" month={month.net} year={year.net} strong />
        </Table>
      </FactSection>
      {!isMiniJob(month.gross) && (
        <FactSection title="Was der Arbeitgeber zahlt">
          <Table>
            {rows([
              ['Rente', (salary) => salary.employer.pension],
              ['Arbeitslosigkeit', (salary) => salary.employer.unemployment],
              ['Krankenkasse', (salary) => salary.employer.health],
              ['Pflege', (salary) => salary.employer.care],
            ])}
            <Row
              label="Mit Brutto"
              month={month.employerTotal}
              year={year.employerTotal}
              strong
            />
          </Table>
        </FactSection>
      )}
    </>
  )
}

const euros = (cents: number) => formatEuros(cents / 100)

function Table({ children }: { children: ReactNode }) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-muted-foreground">
          <td />
          <th scope="col" className="px-2 py-2 text-right font-normal">
            Monat
          </th>
          <th scope="col" className="py-2 pr-4 text-right font-normal">
            Jahr
          </th>
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  )
}

interface RowProps {
  label: string
  /** In cents. */
  month: number
  year: number
  strong?: boolean
}

function Row({ label, month, year, strong }: RowProps) {
  return (
    <tr className={cn('border-t', strong && 'font-bold')}>
      <th scope="row" className={cn('py-2 pl-4 text-left', !strong && 'font-normal')}>
        {label}
      </th>
      <td className="px-2 py-2 text-right whitespace-nowrap tabular-nums">{euros(month)}</td>
      <td className="py-2 pr-4 text-right whitespace-nowrap tabular-nums">{euros(year)}</td>
    </tr>
  )
}

interface SelectFieldProps {
  id: string
  label: string
  value: string | number
  onChange: (value: string) => void
  options: [value: string | number, label: string][]
}

function SelectField({ id, label, value, onChange, options }: SelectFieldProps) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <NativeSelect
        id={id}
        className="w-full"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map(([value, label]) => (
          <NativeSelectOption key={value} value={value}>
            {label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </div>
  )
}

interface SwitchFieldProps {
  id: string
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}

function SwitchField({ id, label, checked, onChange }: SwitchFieldProps) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3">
      <Label htmlFor={id}>{label}</Label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  )
}
