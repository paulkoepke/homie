import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Ellipsis } from 'lucide-react'
import { type FormEvent, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { DeleteButton } from '@/components/delete-button'
import { ErrorText } from '@/components/error-text'
import { ExpenseDialog, ExpenseListDialog, MemberSelect } from '@/components/expense-dialogs'
import { TextField } from '@/components/form-dialog'
import { PageHeader } from '@/components/page-header'
import { QueryStatus } from '@/components/query-status'
import { Button } from '@/components/ui/button'
import { useToday } from '@/hooks/use-today'
import { formatDate, latestFirst } from '@/lib/dates'
import { formatEuros, parseEuros } from '@/lib/euros'
import {
  type Expense,
  type ExpenseList,
  type ExpenseMember,
  settle,
  totalExpenses,
  type Transfer,
} from '@/lib/expense'
import { expenseListsQuery, useChangeExpenses } from '@/lib/expenses'
import { CHANGE_ERROR } from '@/lib/messages'
import { newRow } from '@/lib/new-row'
import { useProfile } from '@/lib/profile'
import { isSameName } from '@/lib/search'
import { vacationsQuery } from '@/lib/vacations'

export function ExpenseListPage() {
  const { id } = useParams()
  const lists = useQuery(expenseListsQuery)
  const people = useQuery(vacationsQuery)
  const change = useChangeExpenses()
  const today = useToday()
  const navigate = useNavigate()
  const [editingList, setEditingList] = useState(false)
  const [openId, setOpenId] = useState<string>()

  const list = lists.data?.find((list) => list.id === id)
  if (!list) {
    return (
      <>
        <PageHeader title="Ausgaben" backTo="/expenses" />
        {lists.data ? (
          <p className="text-muted-foreground">Diese Liste gibt es nicht mehr.</p>
        ) : (
          <QueryStatus queries={[lists]} />
        )}
      </>
    )
  }

  const openExpense = list.expenses.find((expense) => expense.id === openId)
  const add = (values: Pick<Expense, 'member_id' | 'to_member_id' | 'title' | 'amount'>) =>
    change.mutate({
      type: 'save',
      expense: { ...newRow(), list_id: list.id, date: today, ...values },
    })

  return (
    <>
      <PageHeader
        title={list.name}
        backTo="/expenses"
        action={
          <Button
            variant="ghost"
            aria-label="Liste bearbeiten"
            className="size-11 text-muted-foreground"
            onClick={() => setEditingList(true)}
          >
            <Ellipsis aria-hidden />
          </Button>
        }
      />
      {change.isError && <ErrorText>{CHANGE_ERROR}</ErrorText>}
      <div className="grid gap-5">
        <AddExpenseForm
          members={list.expense_members}
          onAdd={(values) => add({ ...values, to_member_id: null })}
        />
        {list.expenses.length === 0 ? (
          <p className="text-center text-muted-foreground">Noch keine Ausgaben eingetragen.</p>
        ) : (
          <>
            <ul className="divide-y rounded-xl border bg-card">
              {latestFirst(list.expenses).map((expense) => (
                <li key={expense.id}>
                  <ExpenseRow
                    expense={expense}
                    members={list.expense_members}
                    onOpen={() => setOpenId(expense.id)}
                  />
                </li>
              ))}
            </ul>
            <Settlement
              list={list}
              onPay={({ from, to, amount }) =>
                add({ member_id: from.id, to_member_id: to.id, title: '', amount })
              }
            />
          </>
        )}
      </div>
      {editingList && (
        <ExpenseListDialog
          list={list}
          people={(people.data ?? []).map(({ name }) => name)}
          onSave={change.mutate}
          onClose={() => setEditingList(false)}
          footer={
            <DeleteButton
              title="Liste löschen?"
              description={`„${list.name}“ wird mit allen Ausgaben für alle im Haushalt gelöscht.`}
              onConfirm={() => {
                change.mutate({ type: 'delete-list', id: list.id })
                void navigate('/expenses', { replace: true })
              }}
            />
          }
        />
      )}
      {openExpense && (
        <ExpenseDialog
          key={openExpense.id}
          expense={openExpense}
          members={list.expense_members}
          onChange={change.mutate}
          onClose={() => setOpenId(undefined)}
        />
      )}
    </>
  )
}

interface AddExpenseFormProps {
  members: ExpenseMember[]
  onAdd: (values: Pick<Expense, 'member_id' | 'title' | 'amount'>) => void
}

function AddExpenseForm({ members, onAdd }: AddExpenseFormProps) {
  const profile = useProfile()
  const [chosenId, setChosenId] = useState<string>()
  const [amount, setAmount] = useState('')
  const [title, setTitle] = useState('')
  const form = useRef<HTMLFormElement>(null)
  const euros = parseEuros(amount)

  // Most people enter what they paid themselves.
  const payer =
    members.find(({ id }) => id === chosenId) ??
    members.find(({ name }) => profile && isSameName(name, profile.first_name)) ??
    members[0]

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!euros || !title.trim() || !payer) return
    onAdd({ member_id: payer.id, title: title.trim(), amount: euros })
    setAmount('')
    setTitle('')
    // Ready for the next one.
    form.current?.querySelector('input')?.focus()
  }

  return (
    <form
      ref={form}
      onSubmit={handleSubmit}
      className="grid grid-cols-2 gap-3 rounded-xl border bg-card p-4"
    >
      <MemberSelect
        label="Wer hat bezahlt?"
        members={members}
        value={payer?.id ?? ''}
        onChange={setChosenId}
      />
      <TextField
        label="Betrag"
        inputMode="decimal"
        placeholder="z. B. 12,50"
        aria-invalid={euros === undefined}
        value={amount}
        onChange={setAmount}
      />
      <div className="col-span-2">
        <TextField label="Wofür?" placeholder="z. B. Kaffee" value={title} onChange={setTitle} />
      </div>
      <Button
        type="submit"
        className="col-span-2 h-11 text-base"
        disabled={!euros || !title.trim() || !payer}
      >
        Eintragen
      </Button>
    </form>
  )
}

interface ExpenseRowProps {
  expense: Expense
  members: ExpenseMember[]
  onOpen: () => void
}

function ExpenseRow({ expense, members, onOpen }: ExpenseRowProps) {
  const { member_id, to_member_id, title, amount, date } = expense
  const nameOf = (id: string) => members.find((member) => member.id === id)?.name
  const day = formatDate(date, { day: 'numeric', month: 'short' })

  return (
    <button
      type="button"
      className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left"
      onClick={onOpen}
    >
      <span className="min-w-0 flex-1">
        <span className="block break-words">
          {to_member_id ? `Zahlung an ${nameOf(to_member_id)}` : title}
        </span>
        <span className="block text-sm text-muted-foreground">
          {nameOf(member_id)}, {day}
        </span>
      </span>
      <span
        className={
          to_member_id ? 'shrink-0 text-muted-foreground tabular-nums' : 'shrink-0 tabular-nums'
        }
      >
        {formatEuros(amount)}
      </span>
    </button>
  )
}

function Settlement({ list, onPay }: { list: ExpenseList; onPay: (transfer: Transfer) => void }) {
  const total = totalExpenses(list)
  const transfers = settle(list)

  return (
    <section>
      <h2 className="mb-1 text-sm font-bold text-primary">Wer gibt wem?</h2>
      <div className="divide-y rounded-xl border bg-card">
        <p className="px-4 py-3 text-sm text-muted-foreground">
          Zusammen {formatEuros(total)}, pro Person{' '}
          {formatEuros(total / list.expense_members.length)}
        </p>
        {transfers.length === 0 && <p className="px-4 py-3">Alles ausgeglichen.</p>}
        {transfers.map((transfer) => (
          <div
            key={`${transfer.from.id}-${transfer.to.id}`}
            className="flex items-center gap-3 px-4 py-3"
          >
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-2">
                {transfer.from.name}
                <ArrowRight aria-label="gibt" className="size-4 text-muted-foreground" />
                {transfer.to.name}
              </p>
              <p className="font-heading text-xl font-medium">{formatEuros(transfer.amount)}</p>
            </div>
            <Button variant="outline" className="h-11" onClick={() => onPay(transfer)}>
              Beglichen
            </Button>
          </div>
        ))}
      </div>
    </section>
  )
}
