import { type FormEvent, useState } from 'react'
import { CategorySelect, UnitSelect } from '@/components/catalog-selects'
import { ErrorText } from '@/components/error-text'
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
import { useOnline } from '@/hooks/use-online'
import type { Category } from '@/lib/catalog'
import type { ItemGroup, ListChange } from '@/lib/list-items'
import { AMOUNT_ERROR, CONNECTION_ERROR } from '@/lib/messages'
import { useSetItemCategory } from '@/lib/shopping'
import { formatAmount, parseAmount } from '@/lib/units'

interface ItemDialogProps {
  group: ItemGroup
  categories: Category[]
  onChange: (change: ListChange) => void
  onDelete: () => void
  onClose: () => void
}

/** Changes the amounts and the section of an item, or removes it. */
export function ItemDialog({ group, categories, onChange, onDelete, onClose }: ItemDialogProps) {
  const online = useOnline()
  const setCategory = useSetItemCategory()
  const [categoryId, setCategoryId] = useState(group.categoryId)
  const [rows, setRows] = useState(() =>
    group.items.map((item) => ({
      item,
      amount: item.amount === null ? '' : formatAmount(item.amount),
      unit: item.unit,
    })),
  )
  const hasInvalidAmount = rows.some((row) => parseAmount(row.amount) === undefined)

  function updateRow(id: string, change: Partial<(typeof rows)[number]>) {
    setRows((rows) => rows.map((row) => (row.item.id === id ? { ...row, ...change } : row)))
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    for (const { item, ...row } of rows) {
      const amount = parseAmount(row.amount) ?? null
      const unit = amount === null ? null : row.unit
      if (amount !== item.amount || unit !== item.unit) {
        onChange({ type: 'quantity', id: item.id, amount, unit })
      }
    }
    if (categoryId === group.categoryId) onClose()
    else setCategory.mutate({ itemId: group.items[0].id, categoryId }, { onSuccess: onClose })
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto overscroll-contain">
        <DialogHeader>
          <DialogTitle>{group.name}</DialogTitle>
          <DialogDescription>
            {rows.length > 1 ? `Zusammen ${group.quantity || 'ohne Menge'}` : 'Artikel bearbeiten'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4">
          <ul className="grid gap-3">
            {rows.map(({ item, amount, unit }) => {
              const source = item.recipes?.name ?? 'Selbst hinzugefügt'
              return (
                <li key={item.id} className="grid gap-2">
                  <Label htmlFor={`amount-${item.id}`}>
                    {rows.length > 1 || item.recipes ? `Menge: ${source}` : 'Menge'}
                  </Label>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      id={`amount-${item.id}`}
                      aria-invalid={parseAmount(amount) === undefined}
                      inputMode="decimal"
                      autoComplete="off"
                      value={amount}
                      onChange={(event) => updateRow(item.id, { amount: event.target.value })}
                    />
                    <UnitSelect
                      aria-label={`Einheit: ${source}`}
                      className="w-full"
                      value={unit}
                      onChange={(unit) => updateRow(item.id, { unit })}
                    />
                  </div>
                </li>
              )
            })}
          </ul>
          {hasInvalidAmount && <ErrorText>{AMOUNT_ERROR}</ErrorText>}
          {categories.length > 1 && (
            <div className="grid gap-2">
              <Label htmlFor="item-category">Abteilung</Label>
              <CategorySelect
                id="item-category"
                className="w-full"
                kinds={[group.items[0].list]}
                categories={categories}
                disabled={!online}
                value={categoryId}
                onChange={setCategoryId}
              />
              <p className="text-sm text-muted-foreground">
                Die App merkt sich die Abteilung für das nächste Mal.
              </p>
            </div>
          )}
          {setCategory.isError && <ErrorText>{CONNECTION_ERROR}</ErrorText>}
          <Button
            type="submit"
            className="h-11 text-base"
            disabled={hasInvalidAmount || setCategory.isPending}
          >
            Speichern
          </Button>
          <Button type="button" variant="destructive" className="h-11" onClick={onDelete}>
            Von der Liste nehmen
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
