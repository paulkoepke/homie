import { Plus } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { Category, Ingredient } from '@/lib/catalog'
import type { ListItem, ShoppingList } from '@/lib/list-items'
import { isSameName, searchByName } from '@/lib/search'
import { createItem } from '@/lib/shopping'
import { formatQuantity, parseEntry } from '@/lib/units'

interface AddItemFormProps {
  list: ShoppingList
  /** Only the sections of this list. */
  categories: Category[]
  /** The ones to suggest. */
  ingredients: Ingredient[]
  onAdd: (item: ListItem) => void
}

/** Adds an ingredient or any other article, optionally with an amount. */
export function AddItemForm({ list, categories, ingredients, onAdd }: AddItemFormProps) {
  const [text, setText] = useState('')
  const entry = parseEntry(text)
  const matches = entry.name ? searchByName(ingredients, entry.name).slice(0, 5) : []
  const quantity = formatQuantity(entry)

  function add(ingredient?: Ingredient) {
    const category =
      categories.find((category) => category.id === ingredient?.category_id) ??
      categories.find((category) => category.is_fallback)
    if (!category || !entry.name) return
    onAdd(createItem({ ...entry, name: ingredient?.name ?? entry.name, list, category, ingredient }))
    setText('')
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    add(ingredients.find((ingredient) => isSameName(ingredient.name, entry.name)))
  }

  return (
    <form onSubmit={handleSubmit} className="mb-5">
      <div className="flex gap-2">
        <Input
          aria-label="Artikel hinzufügen"
          placeholder="Artikel, z. B. 2 Packungen Milch"
          autoComplete="off"
          enterKeyHint="done"
          className="bg-card"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <Button type="submit" aria-label="Hinzufügen" className="size-11" disabled={!entry.name}>
          <Plus aria-hidden className="size-5" />
        </Button>
      </div>
      {matches.length > 0 && (
        <ul aria-label="Vorschläge" className="mt-2 divide-y rounded-xl border bg-card">
          {matches.map((ingredient) => (
            <li key={ingredient.id}>
              <button
                type="button"
                className="flex min-h-11 w-full items-center justify-between gap-3 px-3 text-left"
                onClick={() => add(ingredient)}
              >
                {ingredient.name}
                <span className="text-sm text-muted-foreground">{quantity}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  )
}
