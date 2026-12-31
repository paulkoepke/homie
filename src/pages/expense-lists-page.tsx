import { useQuery } from '@tanstack/react-query'
import { ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ErrorText } from '@/components/error-text'
import { ExpenseListDialog } from '@/components/expense-dialogs'
import { PageHeader } from '@/components/page-header'
import { QueryStatus } from '@/components/query-status'
import { Button } from '@/components/ui/button'
import { formatEuros } from '@/lib/euros'
import { type ExpenseList, settle } from '@/lib/expense'
import { expenseListsQuery, useChangeExpenses } from '@/lib/expenses'
import { CHANGE_ERROR } from '@/lib/messages'
import { vacationsQuery } from '@/lib/vacations'

export function ExpenseListsPage() {
  const lists = useQuery(expenseListsQuery)
  const people = useQuery(vacationsQuery)
  const change = useChangeExpenses()
  const navigate = useNavigate()
  const [creating, setCreating] = useState(false)

  return (
    <>
      <PageHeader
        title="Ausgaben"
        action={
          <Button
            variant="ghost"
            aria-label="Neue Liste"
            className="size-11"
            disabled={!lists.data || !people.data}
            onClick={() => setCreating(true)}
          >
            <Plus aria-hidden className="size-6" />
          </Button>
        }
      />
      {change.isError && <ErrorText>{CHANGE_ERROR}</ErrorText>}
      {!lists.data || !people.data ? (
        <QueryStatus queries={[lists, people]} />
      ) : lists.data.length === 0 ? (
        <div className="grid justify-items-center gap-4 py-6 text-center">
          <p className="text-muted-foreground">
            Tragt ein, wer was bezahlt hat, und seht sofort, wer wem noch etwas schuldet.
          </p>
          <Button className="h-11 text-base" onClick={() => setCreating(true)}>
            <Plus aria-hidden />
            Neue Liste
          </Button>
        </div>
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {lists.data.map((list) => (
            <li key={list.id}>
              <Link
                to={`/expenses/${list.id}`}
                className="flex min-h-16 items-center gap-3 py-2 pr-3 pl-4"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-heading text-lg font-medium break-words">
                    {list.name}
                  </span>
                  <span className="block text-sm text-muted-foreground">{summary(list)}</span>
                </span>
                <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {creating && people.data && (
        <ExpenseListDialog
          people={people.data.map(({ name }) => name)}
          onSave={(save) => {
            change.mutate(save)
            void navigate(`/expenses/${save.list.id}`)
          }}
          onClose={() => setCreating(false)}
        />
      )}
    </>
  )
}

function summary(list: ExpenseList): string {
  if (list.expenses.length === 0) return 'Noch keine Ausgaben'
  const transfers = settle(list)
  if (transfers.length === 0) return 'Ausgeglichen'
  if (transfers.length > 1) return `${transfers.length} Zahlungen offen`
  const [{ from, to, amount }] = transfers
  return `${from.name} gibt ${to.name} ${formatEuros(amount)}`
}
