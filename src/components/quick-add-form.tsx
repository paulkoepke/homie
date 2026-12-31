import { Plus } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface QuickAddFormProps {
  label: string
  placeholder: string
  onAdd: (text: string) => void
}

/** Adds one entry after the other by its name. */
export function QuickAddForm({ label, placeholder, onAdd }: QuickAddFormProps) {
  const [text, setText] = useState('')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!text.trim()) return
    onAdd(text.trim())
    setText('')
  }

  return (
    <form onSubmit={handleSubmit} className="mb-5 flex gap-2">
      <Input
        aria-label={label}
        placeholder={placeholder}
        autoComplete="off"
        enterKeyHint="done"
        className="bg-card"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <Button type="submit" aria-label="Hinzufügen" className="size-11" disabled={!text.trim()}>
        <Plus aria-hidden className="size-5" />
      </Button>
    </form>
  )
}
