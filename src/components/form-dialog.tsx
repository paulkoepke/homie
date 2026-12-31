import { type ComponentProps, type FormEvent, type ReactNode, useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface FormDialogProps {
  title: string
  disabled: boolean
  /** The dialog waits for a promise and stays open if it fails. The caller shows the error. */
  onSubmit: () => unknown
  onClose: () => void
  children: ReactNode
  /** Shown below the save button, e.g. to delete. */
  footer?: ReactNode
}

/** A dialog that saves its fields and closes. */
export function FormDialog({
  title,
  disabled,
  onSubmit,
  onClose,
  children,
  footer,
}: FormDialogProps) {
  const [isBusy, setIsBusy] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const result = onSubmit()
    if (result instanceof Promise) {
      setIsBusy(true)
      try {
        await result
      } catch {
        setIsBusy(false)
        return
      }
    }
    onClose()
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        aria-describedby={undefined}
        className="max-h-[85dvh] overflow-y-auto overscroll-contain"
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4">
          {children}
          <Button type="submit" className="h-11 text-base" disabled={disabled || isBusy}>
            {isBusy ? 'Speichern …' : 'Speichern'}
          </Button>
          {footer}
        </form>
      </DialogContent>
    </Dialog>
  )
}

interface DateFieldProps {
  label: string
  min?: string
  max?: string
  value: string
  onChange: (date: string) => void
}

export function DateField({ label, min, max, value, onChange }: DateFieldProps) {
  const id = useId()
  return (
    <div className="grid min-w-0 gap-2">
      <Label htmlFor={id}>{label}</Label>
      {/* Without appearance-none, Safari on iPhone ignores the width. */}
      <Input
        id={id}
        type="date"
        min={min}
        max={max}
        className="appearance-none"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}

type TextFieldProps = Omit<ComponentProps<typeof Input>, 'onChange'> & {
  label: string
  hint?: ReactNode
  onChange: (value: string) => void
}

export function TextField({ label, hint, onChange, ...props }: TextFieldProps) {
  const id = useId()
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(event) => onChange(event.target.value)}
        {...props}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  )
}
