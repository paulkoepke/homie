import { Plus, X } from 'lucide-react'
import { type KeyboardEvent, type ReactNode, useId, useState } from 'react'
import { DeleteButton } from '@/components/delete-button'
import { DateField, FormDialog, TextField } from '@/components/form-dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { formatEuros, parseEuros } from '@/lib/euros'
import type { Expense, ExpenseChange, ExpenseList, ExpenseMember } from '@/lib/expense'
import { newRow } from '@/lib/new-row'
import { isSameName } from '@/lib/search'

interface ExpenseListDialogProps {
  /** Without one, a new list is created. */
  list?: ExpenseList
  /** Names of the people in the household. */
  people: string[]
  onSave: (change: Extract<ExpenseChange, { type: 'save-list' }>) => void
  onClose: () => void
  footer?: ReactNode
}

export function ExpenseListDialog({
  list,
  people,
  onSave,
  onClose,
  footer,
}: ExpenseListDialogProps) {
  const [row] = useState(() =>
    list
      ? { id: list.id, name: list.name, created_at: list.created_at }
      : { ...newRow(), name: '' },
  )
  const [name, setName] = useState(row.name)
  const [members, setMembers] = useState<ExpenseMember[]>(
    () => list?.expense_members ?? withNames([], people),
  )
  const [guest, setGuest] = useState('')

  /** Adds names that are not in the list yet. */
  function withNames(members: ExpenseMember[], names: string[]): ExpenseMember[] {
    return names
      .map((name) => name.trim())
      .filter((name) => name && !members.some((member) => isSameName(member.name, name)))
      .reduce((all, name) => [...all, { ...newRow(), list_id: row.id, name }], members)
  }

  function addGuest() {
    setMembers(withNames(members, [guest]))
    setGuest('')
  }

  function handleKey(event: KeyboardEvent) {
    // Would save the list.
    if (event.key !== 'Enter' || !guest.trim()) return
    event.preventDefault()
    addGuest()
  }

  const hasExpenses = ({ id }: ExpenseMember) =>
    list?.expenses.some(({ member_id, to_member_id }) => member_id === id || to_member_id === id)

  // A name that was typed but not added yet counts as well.
  const all = withNames(members, [guest])
  const missing = people.filter((name) => !members.some((member) => isSameName(member.name, name)))

  return (
    <FormDialog
      title={list ? 'Liste bearbeiten' : 'Neue Ausgabenliste'}
      disabled={!name.trim() || all.length < 2}
      onSubmit={() =>
        onSave({
          type: 'save-list',
          list: { ...row, name: name.trim() },
          members: all,
          removedIds: (list?.expense_members ?? [])
            .map(({ id }) => id)
            .filter((id) => !all.some((member) => member.id === id)),
        })
      }
      onClose={onClose}
      footer={footer}
    >
      <TextField label="Name" placeholder="z. B. Urlaub Italien" value={name} onChange={setName} />
      <div className="grid gap-2">
        <h3 className="text-sm font-medium">Wer macht mit?</h3>
        <ul className="divide-y rounded-xl border bg-card">
          {members.map((member) => (
            <li key={member.id} className="flex min-h-12 items-center gap-2 pl-4">
              <span className="min-w-0 flex-1 break-words">{member.name}</span>
              {hasExpenses(member) ? (
                <span className="pr-4 text-sm text-muted-foreground">Hat Einträge</span>
              ) : (
                <Button
                  type="button"
                  variant="ghost"
                  aria-label={`${member.name} entfernen`}
                  className="size-11 text-muted-foreground"
                  onClick={() => setMembers(members.filter(({ id }) => id !== member.id))}
                >
                  <X aria-hidden />
                </Button>
              )}
            </li>
          ))}
        </ul>
        {missing.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {missing.map((name) => (
              <Button
                key={name}
                type="button"
                variant="outline"
                className="h-10"
                onClick={() => setMembers(withNames(members, [name]))}
              >
                <Plus aria-hidden />
                {name}
              </Button>
            ))}
          </div>
        )}
      </div>
      <div className="grid grid-cols-[1fr_auto] items-end gap-2">
        <TextField
          label="Gast hinzufügen"
          autoCapitalize="words"
          enterKeyHint="done"
          value={guest}
          onChange={setGuest}
          onKeyDown={handleKey}
        />
        <Button
          type="button"
          variant="outline"
          aria-label="Gast hinzufügen"
          className="size-11"
          disabled={!guest.trim()}
          onClick={addGuest}
        >
          <Plus aria-hidden />
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        Alle Ausgaben werden gleichmäßig auf alle verteilt
        {list && ', auch die bisherigen, wenn jemand dazukommt'}. Es braucht mindestens zwei
        Personen.
      </p>
    </FormDialog>
  )
}

interface MemberSelectProps {
  label: string
  members: ExpenseMember[]
  value: string
  onChange: (id: string) => void
}

export function MemberSelect({ label, members, value, onChange }: MemberSelectProps) {
  const id = useId()
  return (
    <div className="grid min-w-0 gap-2">
      <Label htmlFor={id}>{label}</Label>
      <NativeSelect
        id={id}
        className="w-full"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {members.map(({ id, name }) => (
          <NativeSelectOption key={id} value={id}>
            {name}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </div>
  )
}

interface ExpenseDialogProps {
  expense: Expense
  members: ExpenseMember[]
  onChange: (change: ExpenseChange) => void
  onClose: () => void
}

/** Edits an expense or a payment between two members. */
export function ExpenseDialog({ expense, members, onChange, onClose }: ExpenseDialogProps) {
  const isPayment = expense.to_member_id !== null
  const [memberId, setMemberId] = useState(expense.member_id)
  const [toMemberId, setToMemberId] = useState(expense.to_member_id)
  const [title, setTitle] = useState(expense.title)
  const [amount, setAmount] = useState(formatEuros(expense.amount))
  const [date, setDate] = useState(expense.date)
  const euros = parseEuros(amount)

  return (
    <FormDialog
      title={isPayment ? 'Zahlung bearbeiten' : 'Ausgabe bearbeiten'}
      disabled={!euros || !date || (isPayment ? memberId === toMemberId : !title.trim())}
      onSubmit={() => {
        if (!euros) return
        onChange({
          type: 'save',
          expense: {
            ...expense,
            member_id: memberId,
            to_member_id: toMemberId,
            title: title.trim(),
            amount: euros,
            date,
          },
        })
      }}
      onClose={onClose}
      footer={
        <DeleteButton
          title={isPayment ? 'Zahlung löschen?' : 'Ausgabe löschen?'}
          description="Danach wird neu berechnet, wer wem etwas schuldet."
          onConfirm={() => {
            onChange({ type: 'delete', id: expense.id })
            onClose()
          }}
        />
      }
    >
      <MemberSelect
        label={isPayment ? 'Von' : 'Wer hat bezahlt?'}
        members={members}
        value={memberId}
        onChange={setMemberId}
      />
      {toMemberId !== null && (
        <MemberSelect label="An" members={members} value={toMemberId} onChange={setToMemberId} />
      )}
      <TextField
        label="Betrag"
        inputMode="decimal"
        aria-invalid={euros === undefined}
        value={amount}
        onChange={setAmount}
      />
      {!isPayment && <TextField label="Wofür?" value={title} onChange={setTitle} />}
      <DateField label="Datum" value={date} onChange={setDate} />
    </FormDialog>
  )
}
