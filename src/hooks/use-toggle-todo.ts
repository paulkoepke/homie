import { useLinger } from '@/hooks/use-linger'
import { confetti } from '@/lib/effects'
import { isLastOpen, type Todo, type TodoChange, toggleChange } from '@/lib/todo-lists'

/** Checks todos with an animation, and with confetti for the last one of a list. */
export function useToggleTodo(onChange: (change: TodoChange) => void, today: string) {
  const { hold, isHeld, show } = useLinger<Todo>()

  function toggle(todo: Todo, list: Todo[]) {
    // Still shows the state before the last tap.
    if (isHeld(todo.id)) return
    const change = toggleChange(todo, today)
    if (!todo.done_at) hold([todo])
    // A repeating one stays open.
    if (change.type === 'check' && isLastOpen(list, todo)) confetti()
    onChange(change)
  }

  return { toggle, isHeld, show }
}
