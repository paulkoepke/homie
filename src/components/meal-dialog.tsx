import { useState } from 'react'
import { Link } from 'react-router'
import { ErrorText } from '@/components/error-text'
import { RecipeImage } from '@/components/recipe-image'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import type { Category, Ingredient, Recipe } from '@/lib/catalog'
import { formatDate } from '@/lib/dates'
import { type ListItem, mealTarget, type ShoppingList } from '@/lib/list-items'
import { type Meal, useRemoveMeal, useSetMeal } from '@/lib/meal-plan'
import { AMOUNT_ERROR, CONNECTION_ERROR } from '@/lib/messages'
import { searchByName } from '@/lib/search'
import { createItem, useChangeList } from '@/lib/shopping'
import { formatAmount, parseAmount, unitLabels } from '@/lib/units'

interface MealDialogProps {
  date: string
  meal?: Meal
  recipes: Recipe[]
  ingredients: Ingredient[]
  categories: Category[]
  lists: ShoppingList[]
  /** What was put on the lists for this meal. */
  listItems: ListItem[]
  onClose: () => void
}

/** Chooses the meal of a day and puts its ingredients on the shopping list. */
export function MealDialog({ date, meal, recipes, onClose, ...props }: MealDialogProps) {
  const [choosing, setChoosing] = useState(false)
  const recipe = recipes.find((recipe) => recipe.id === meal?.recipe_id)
  const day = formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto overscroll-contain">
        {meal && recipe && !choosing ? (
          <>
            <DialogHeader>
              <DialogTitle className="pr-8 font-heading text-xl">{recipe.name}</DialogTitle>
              <DialogDescription>{day}</DialogDescription>
            </DialogHeader>
            {recipe.image_path && (
              <RecipeImage path={recipe.image_path} className="aspect-2/1 w-full rounded-lg" />
            )}
            {recipe.description && <p className="whitespace-pre-line">{recipe.description}</p>}
            <Button asChild variant="outline" className="h-11">
              <Link to={`/recipes/${recipe.id}`} state={{ backTo: `/week?week=${date}` }}>
                Rezept ansehen
              </Link>
            </Button>
            <MealIngredients meal={meal} recipe={recipe} onAdded={onClose} {...props} />
            <MealActions meal={meal} onChoose={() => setChoosing(true)} onRemoved={onClose} />
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Gericht wählen</DialogTitle>
              <DialogDescription>{day}</DialogDescription>
            </DialogHeader>
            <RecipeChoice
              date={date}
              recipes={recipes.filter((recipe) => !recipe.archived_at)}
              onChosen={onClose}
            />
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

interface RecipeChoiceProps {
  date: string
  recipes: Recipe[]
  onChosen: () => void
}

function RecipeChoice({ date, recipes, onChosen }: RecipeChoiceProps) {
  const setMeal = useSetMeal()
  const [search, setSearch] = useState('')
  const matches = searchByName(recipes, search)

  if (recipes.length === 0) {
    return <p>Lege zuerst unter „Rezepte“ ein Gericht an.</p>
  }
  return (
    <>
      <Input
        type="search"
        aria-label="Gericht suchen"
        placeholder="Suchen"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {setMeal.isError && <ErrorText>{CONNECTION_ERROR}</ErrorText>}
      {/* A fixed height, so that nothing jumps while searching. */}
      <ul className="-mx-4 h-[50dvh] divide-y overflow-y-auto overscroll-contain border-t px-4">
        {matches.map((recipe) => (
          <li key={recipe.id}>
            <button
              type="button"
              className="flex w-full items-center gap-3 py-2 text-left font-heading text-base"
              disabled={setMeal.isPending}
              onClick={() => setMeal.mutate({ date, recipe_id: recipe.id }, { onSuccess: onChosen })}
            >
              <RecipeImage path={recipe.image_path} className="h-11 w-16 rounded-lg" />
              {recipe.name}
            </button>
          </li>
        ))}
        {matches.length === 0 && (
          <li className="py-3 text-muted-foreground">Nichts gefunden.</li>
        )}
      </ul>
    </>
  )
}

interface MealIngredientsProps {
  meal: Meal
  recipe: Recipe
  ingredients: Ingredient[]
  categories: Category[]
  lists: ShoppingList[]
  listItems: ListItem[]
  onAdded: () => void
}

function MealIngredients({
  meal,
  recipe,
  ingredients,
  categories,
  lists,
  listItems,
  onAdded,
}: MealIngredientsProps) {
  const change = useChangeList()
  const rows = recipe.recipe_ingredients.flatMap(({ ingredient_id, amount, unit }) => {
    const ingredient = ingredients.find((ingredient) => ingredient.id === ingredient_id)
    const category = categories.find((category) => category.id === ingredient?.category_id)
    if (!ingredient || !category) return []
    // Without an amount there is no unit either, offer the usual one.
    return [{ ingredient, category, amount, unit: amount === null ? ingredient.default_unit : unit }]
  })
  const [selected, setSelected] = useState(
    () => new Set(rows.filter((row) => !row.ingredient.is_pantry).map((row) => row.ingredient.id)),
  )
  const [amounts, setAmounts] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      rows.map((row) => [row.ingredient.id, row.amount === null ? '' : formatAmount(row.amount)]),
    ),
  )
  const isInvalid = (id: string) => parseAmount(amounts[id] ?? '') === undefined
  const hasInvalidAmount = [...selected].some(isInvalid)
  const openItems = listItems.filter((item) => !item.checked_at)

  function toggle(id: string) {
    setSelected((selected) => {
      const next = new Set(selected)
      if (!next.delete(id)) next.add(id)
      return next
    })
  }

  function addToList() {
    change.mutate({
      type: 'add',
      items: rows
        .filter((row) => selected.has(row.ingredient.id))
        .flatMap(({ ingredient, category, unit }) => {
          const target = mealTarget(lists, categories, category)
          if (!target) return []
          return createItem({
            ...target,
            amount: parseAmount(amounts[ingredient.id] ?? '') ?? null,
            unit,
            name: ingredient.name,
            ingredient,
            meal: { id: meal.id, recipe },
          })
        }),
    })
    onAdded()
  }

  if (rows.length === 0) {
    return <p className="text-muted-foreground">Dieses Rezept hat noch keine Zutaten.</p>
  }
  return (
    <div className="grid gap-3">
      <ul className="divide-y rounded-xl border">
        {rows.map(({ ingredient, unit }) => (
          <li key={ingredient.id} className="flex items-center gap-2 py-1 pr-3">
            <label className="flex min-h-11 min-w-0 flex-1 items-center gap-3 pl-3">
              <input
                type="checkbox"
                className="size-5 shrink-0 accent-primary"
                checked={selected.has(ingredient.id)}
                onChange={() => toggle(ingredient.id)}
              />
              <span className="min-w-0 flex-1">
                {ingredient.name}
                {ingredient.is_pantry && (
                  <span className="text-sm text-muted-foreground"> · Vorrat</span>
                )}
              </span>
            </label>
            <Input
              aria-label={`Menge ${ingredient.name}`}
              aria-invalid={isInvalid(ingredient.id)}
              inputMode="decimal"
              autoComplete="off"
              className="w-16 text-right"
              value={amounts[ingredient.id] ?? ''}
              onChange={(event) =>
                setAmounts((amounts) => ({ ...amounts, [ingredient.id]: event.target.value }))
              }
            />
            <span className="w-16 shrink-0 text-sm text-muted-foreground">
              {unit && unitLabels[unit]}
            </span>
          </li>
        ))}
      </ul>
      {listItems.length > 0 && (
        <div role="status" className="grid gap-2 rounded-xl bg-muted p-3">
          <p>
            Dieses Gericht steht schon auf der Liste. Wenn du es noch einmal hinzufügst, verdoppeln
            sich die Mengen.
          </p>
          {openItems.length > 0 && (
            <Button
              variant="outline"
              className="h-11"
              onClick={() =>
                change.mutate({ type: 'delete', ids: openItems.map((item) => item.id) })
              }
            >
              Wieder von der Liste nehmen
            </Button>
          )}
        </div>
      )}
      {hasInvalidAmount && <ErrorText>{AMOUNT_ERROR}</ErrorText>}
      <Button
        className="h-11 text-base"
        disabled={selected.size === 0 || hasInvalidAmount}
        onClick={addToList}
      >
        {listItems.length > 0 ? 'Trotzdem hinzufügen' : 'Auf die Einkaufsliste'} ({selected.size})
      </Button>
    </div>
  )
}

interface MealActionsProps {
  meal: Meal
  onChoose: () => void
  onRemoved: () => void
}

function MealActions({ meal, onChoose, onRemoved }: MealActionsProps) {
  const removeMeal = useRemoveMeal()
  return (
    <>
      {removeMeal.isError && <ErrorText>{CONNECTION_ERROR}</ErrorText>}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" className="h-11" onClick={onChoose}>
          Anderes Gericht
        </Button>
        <Button
          variant="destructive"
          className="h-11"
          disabled={removeMeal.isPending}
          onClick={() => removeMeal.mutate(meal.id, { onSuccess: onRemoved })}
        >
          Entfernen
        </Button>
      </div>
    </>
  )
}
