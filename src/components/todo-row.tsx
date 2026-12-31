import type { ReactNode } from 'react'
import { formatSchedule, type Todo } from '@/lib/todo-lists'
import { cn } from '@/lib/utils'

interface TodoRowProps {
  todo: Todo
  today: string
  /** Was checked just now and is about to leave. */
  leaving?: boolean
  onToggle: () => void
  /** What is at the end of the line. */
  children: ReactNode
}

export function TodoRow({ todo, today, leaving = false, onToggle, children }: TodoRowProps) {
  const done = Boolean(todo.done_at)
  const schedule = done ? '' : formatSchedule(todo, today)
  const overdue = todo.due_date !== null && todo.due_date < today
  return (
    <li className="flex items-center">
      <label className="flex min-h-13 min-w-0 flex-1 items-center gap-3 py-2 pl-3">
        <input
          type="checkbox"
          className={cn('size-5 shrink-0 accent-primary', leaving && 'animate-hop')}
          checked={done || leaving}
          onChange={onToggle}
        />
        <span className="min-w-0">
          <span className={cn('block break-words', done && 'text-muted-foreground line-through')}>
            <span className={cn(leaving && 'animate-strike')}>{todo.title}</span>
          </span>
          {schedule && (
            <span
              className={cn('block text-sm text-muted-foreground', overdue && 'text-destructive')}
            >
              {schedule}
            </span>
          )}
        </span>
      </label>
      {children}
    </li>
  )
}
