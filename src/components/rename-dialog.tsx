import { type FormEvent, type ReactNode, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface RenameDialogProps {
  title: string
  label: string
  name: string
  onSave: (name: string) => void
  onClose: () => void
  /** The button to delete it. */
  children: ReactNode
}

export function RenameDialog({ title, label, name, onSave, onClose, children }: RenameDialogProps) {
  const [text, setText] = useState(name)

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (text.trim() !== name) onSave(text.trim())
    onClose()
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="sr-only">Umbenennen oder löschen</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="rename">{label}</Label>
            <Input
              id="rename"
              autoComplete="off"
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
          </div>
          <Button type="submit" className="h-11 text-base" disabled={!text.trim()}>
            Speichern
          </Button>
          {children}
        </form>
      </DialogContent>
    </Dialog>
  )
}
