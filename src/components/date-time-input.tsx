import { Calendar, Clock, type LucideIcon } from 'lucide-react'
import { type ComponentProps, useEffect, useRef, useState } from 'react'
import { Input } from '@/components/ui/input'
import { formatDate } from '@/lib/dates'
import {
  formatDateInput,
  maskDate,
  maskTime,
  parseDateInput,
  parseTimeInput,
} from '@/lib/typed-input'

type InputProps = Omit<
  ComponentProps<typeof Input>,
  'type' | 'value' | 'onChange' | 'min' | 'max'
> & {
  value: string
  onChange: (value: string) => void
}

/** A date to type as digits, with the calendar of the device behind a button. */
export function DateInput({ min, max, ...props }: InputProps & { min?: string; max?: string }) {
  // Nothing after max can be meant, and without one a few decades ahead.
  const [soon] = useState(() => new Date().getFullYear() + 30)
  const lastShortYear = max ? Number(max.slice(0, 4)) : soon
  const format = (date: string) => formatDate(date, { dateStyle: 'medium' })

  function rangeError(date: string) {
    if (min && date < min) return `Frühestens am ${format(min)}.`
    if (max && date > max) return `Spätestens am ${format(max)}.`
    return ''
  }

  return (
    <TypedInput
      {...props}
      placeholder="TT.MM.JJJJ"
      toText={formatDateInput}
      mask={maskDate}
      parse={(text) => parseDateInput(text, lastShortYear)}
      invalidMessage="Ungültiges Datum (TT.MM.JJJJ)."
      rangeError={rangeError}
      picker={{ type: 'date', min, max, label: 'Kalender öffnen', Icon: Calendar }}
    />
  )
}

/** A time to type as digits, with the clock of the device behind a button. */
export function TimeInput(props: InputProps) {
  return (
    <TypedInput
      {...props}
      placeholder="--:--"
      toText={(time) => time}
      mask={maskTime}
      parse={parseTimeInput}
      invalidMessage="Ungültige Uhrzeit (HH:MM)."
      picker={{ type: 'time', label: 'Uhr öffnen', Icon: Clock }}
    />
  )
}

interface TypedInputProps extends InputProps {
  toText: (value: string) => string
  mask: (text: string) => string
  /** Null while the text is not a complete value. */
  parse: (text: string) => string | null
  invalidMessage: string
  rangeError?: (value: string) => string
  picker: { type: 'date' | 'time'; min?: string; max?: string; label: string; Icon: LucideIcon }
}

function TypedInput({
  value,
  onChange,
  toText,
  mask,
  parse,
  invalidMessage,
  rangeError,
  picker: { label, Icon, ...picker },
  ...props
}: TypedInputProps) {
  const ref = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState({ value, text: toText(value) })
  const [isFocused, setIsFocused] = useState(false)
  // Changed from outside, e.g. with the picker.
  if (draft.value !== value) setDraft({ value, text: toText(value) })

  const parsed = draft.text ? parse(draft.text) : ''
  const error = parsed === null ? invalidMessage : parsed ? (rangeError?.(parsed) ?? '') : ''
  // The browser then refuses to save the form and points at this field.
  useEffect(() => ref.current?.setCustomValidity(error), [error])
  // Not while someone is still typing.
  const showsError = error !== '' && !isFocused

  function handleText(input: HTMLInputElement) {
    // Corrections in the middle stay as typed, or the digits would move around.
    const isAtEnd = input.selectionStart === input.value.length
    const text = isAtEnd ? mask(input.value) : input.value.replaceAll(',', '.')
    const next = text ? parse(text) : ''
    // An incomplete text keeps the last value, so that nothing else in the form jumps.
    setDraft({ value: next ?? value, text })
    if (next !== null && next !== value) onChange(next)
  }

  return (
    <div className="grid min-w-0 content-start gap-1">
      <div className="relative">
        <Input
          {...props}
          ref={ref}
          type="text"
          // The number pad with a separator key, a comma on German phones.
          inputMode="decimal"
          autoComplete="off"
          className="pr-11"
          aria-invalid={showsError}
          value={draft.text}
          onChange={(event) => handleText(event.target)}
          onFocus={({ target }) => {
            setIsFocused(true)
            // Typing replaces the old value. Later, or the tap would undo the selection.
            requestAnimationFrame(() => target.select())
          }}
          onBlur={() => {
            setIsFocused(false)
            if (parsed) setDraft({ value, text: toText(parsed) })
          }}
        />
        <div className="absolute inset-y-0 right-0 w-11">
          <Icon
            aria-hidden
            className="pointer-events-none absolute inset-0 m-auto size-5 text-muted-foreground"
          />
          {/* The real field lies invisibly over the icon: a tap on it opens the picker
              on every phone. It does not belong to the form, which would validate it. */}
          <input
            {...picker}
            form=""
            tabIndex={-1}
            aria-label={label}
            className="absolute inset-0 size-full cursor-pointer appearance-none opacity-0"
            value={value}
            onChange={(event) => {
              const next = event.target.value
              setDraft({ value: next, text: toText(next) })
              onChange(next)
            }}
            onClick={(event) => {
              // Desktop browsers open it only on their own icon otherwise.
              try {
                event.currentTarget.showPicker()
              } catch {
                // The tap opens it anyway.
              }
            }}
          />
        </div>
      </div>
      {showsError && <p className="text-sm text-destructive">{error}</p>}
    </div>
  )
}
