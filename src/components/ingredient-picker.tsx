import { Plus } from 'lucide-react'
import { useState } from 'react'
import { CategorySelect, UnitSelect } from '@/components/catalog-selects'
import { ErrorText } from '@/components/error-text'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { type Category, describeError, type Ingredient, useSaveIngredient } from '@/lib/catalog'
import { isSameName, searchByName } from '@/lib/search'
import type { Unit } from '@/lib/units'

interface IngredientPickerProps {
  ingredients: Ingredient[]
  categories: Category[]
  excludedIds: string[]
  onPick: (ingredient: Ingredient) => void
}

/** Search field that adds a known ingredient or creates a new one. */
export function IngredientPicker({
  ingredients,
  categories,
  excludedIds,
  onPick,
}: IngredientPickerProps) {
  const [search, setSearch] = useState('')
  const [creating, setCreating] = useState(false)

  const name = search.trim()
  const known = ingredients.find((ingredient) => isSameName(ingredient.name, name))
  const matches = name
    ? searchByName(ingredients, name)
        .filter((ingredient) => !excludedIds.includes(ingredient.id))
        .slice(0, 6)
    : []

  function pick(ingredient: Ingredient) {
    setSearch('')
    setCreating(false)
    onPick(ingredient)
  }

  return (
    <div className="grid gap-2">
      <Input
        aria-label="Zutat hinzufügen"
        placeholder="Zutat hinzufügen"
        autoComplete="off"
        value={search}
        onChange={(event) => {
          setSearch(event.target.value)
          setCreating(false)
        }}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return
          // Enter must not submit the surrounding form.
          event.preventDefault()
          if (matches.length > 0) pick(matches[0])
        }}
      />
      {creating ? (
        <NewIngredient
          key={name}
          name={name}
          categories={categories}
          onCreated={pick}
          onCancel={() => setCreating(false)}
        />
      ) : (
        name && (
          <ul className="divide-y rounded-lg border">
            {matches.map((ingredient) => (
              <li key={ingredient.id}>
                <button
                  type="button"
                  className="min-h-11 w-full px-3 text-left"
                  onClick={() => pick(ingredient)}
                >
                  {ingredient.name}
                </button>
              </li>
            ))}
            {!known && (
              <li>
                <button
                  type="button"
                  className="flex min-h-11 w-full items-center gap-2 px-3 text-left font-medium"
                  onClick={() => setCreating(true)}
                >
                  <Plus aria-hidden className="size-4 shrink-0" />„{name}“ neu anlegen
                </button>
              </li>
            )}
            {known && excludedIds.includes(known.id) && (
              <li className="px-3 py-2.5 text-muted-foreground">
                „{known.name}“ ist schon im Rezept.
              </li>
            )}
          </ul>
        )
      )}
    </div>
  )
}

interface NewIngredientProps {
  name: string
  categories: Category[]
  onCreated: (ingredient: Ingredient) => void
  onCancel: () => void
}

function NewIngredient({ name, categories, onCreated, onCancel }: NewIngredientProps) {
  const [categoryId, setCategoryId] = useState('')
  const [unit, setUnit] = useState<Unit | null>('piece')
  const save = useSaveIngredient()

  return (
    <div className="grid gap-3 rounded-lg border p-3">
      <p className="font-medium">„{name}“ neu anlegen</p>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        {/* Meals are bought in the supermarket. */}
        <CategorySelect
          aria-label="Abteilung"
          className="w-full"
          kinds={['supermarket']}
          categories={categories}
          value={categoryId}
          onChange={setCategoryId}
        />
        <UnitSelect aria-label="Übliche Einheit" value={unit} onChange={setUnit} />
      </div>
      {save.isError && <ErrorText>{describeError(save.error)}</ErrorText>}
      <div className="flex gap-2">
        <Button
          type="button"
          className="h-11 flex-1"
          disabled={!categoryId || save.isPending}
          onClick={() =>
            save.mutate(
              { name, category_id: categoryId, default_unit: unit, is_pantry: false },
              { onSuccess: onCreated },
            )
          }
        >
          Anlegen
        </Button>
        <Button type="button" variant="outline" className="h-11" onClick={onCancel}>
          Abbrechen
        </Button>
      </div>
    </div>
  )
}
