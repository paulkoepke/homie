import { useQuery } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { UnitSelect } from '@/components/catalog-selects'
import { DeleteButton } from '@/components/delete-button'
import { ErrorText } from '@/components/error-text'
import { ImageField } from '@/components/image-field'
import { IngredientPicker } from '@/components/ingredient-picker'
import { PageHeader } from '@/components/page-header'
import { RecipeStepsField, type StepRow } from '@/components/recipe-steps-field'
import { QueryStatus } from '@/components/query-status'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  categoriesQuery,
  type Category,
  type Ingredient,
  ingredientsQuery,
  type Recipe,
  recipesQuery,
  recipeSteps,
  useArchiveRecipe,
  useDeleteRecipe,
  useSaveRecipe,
} from '@/lib/catalog'
import { AMOUNT_ERROR, CONNECTION_ERROR } from '@/lib/messages'
import { formatAmount, parseAmount, type Unit } from '@/lib/units'

/** Creates a recipe, or edits the one from the URL. */
export function RecipeEditPage() {
  const { id } = useParams()
  const recipes = useQuery(recipesQuery)
  const ingredients = useQuery(ingredientsQuery)
  const categories = useQuery(categoriesQuery)
  const recipe = recipes.data?.find((recipe) => recipe.id === id)
  const loaded = recipes.data && ingredients.data && categories.data

  return (
    <>
      <PageHeader title={id ? 'Rezept bearbeiten' : 'Neues Rezept'} backTo={id ? `/recipes/${id}` : '/recipes'} />
      {!loaded ? (
        <QueryStatus queries={[recipes, ingredients, categories]} />
      ) : id && !recipe ? (
        <p>Dieses Rezept gibt es nicht mehr.</p>
      ) : (
        <RecipeForm
          key={id}
          recipe={recipe}
          ingredients={ingredients.data}
          categories={categories.data}
        />
      )}
    </>
  )
}

/** For number inputs, which are empty or valid when the form is sent. */
const toNumber = (input: string) => (input === '' ? null : Number(input))

interface Row {
  ingredientId: string
  amount: string
  unit: Unit | null
}

interface RecipeFormProps {
  recipe?: Recipe
  ingredients: Ingredient[]
  categories: Category[]
}

function RecipeForm({ recipe, ingredients, categories }: RecipeFormProps) {
  const navigate = useNavigate()
  const save = useSaveRecipe(recipe)
  const archive = useArchiveRecipe()
  const remove = useDeleteRecipe()
  const [name, setName] = useState(recipe?.name ?? '')
  const [description, setDescription] = useState(recipe?.description ?? '')
  const [steps, setSteps] = useState<StepRow[]>(() =>
    (recipe ? recipeSteps(recipe) : []).map((step) => ({ ...step, id: crypto.randomUUID() })),
  )
  const [duration, setDuration] = useState(recipe?.duration_minutes?.toString() ?? '')
  const [calories, setCalories] = useState(recipe?.calories?.toString() ?? '')
  const [protein, setProtein] = useState(recipe?.protein?.toString() ?? '')
  const [image, setImage] = useState<Blob | null>()
  const [addedId, setAddedId] = useState<string>()
  // Kept here as well, so that a new ingredient shows before the catalog reloads.
  const [created, setCreated] = useState<Ingredient[]>([])
  const findIngredient = (id: string) =>
    [...ingredients, ...created].find((ingredient) => ingredient.id === id)
  const [rows, setRows] = useState<Row[]>(() =>
    (recipe?.recipe_ingredients ?? []).map((item) => ({
      ingredientId: item.ingredient_id,
      amount: item.amount === null ? '' : formatAmount(item.amount),
      unit: item.unit ?? (item.amount === null ? defaultUnit(item.ingredient_id) : null),
    })),
  )

  function defaultUnit(id: string) {
    return findIngredient(id)?.default_unit ?? null
  }

  function updateRow(ingredientId: string, change: Partial<Row>) {
    setRows((rows) =>
      rows.map((row) => (row.ingredientId === ingredientId ? { ...row, ...change } : row)),
    )
  }

  function addIngredient(ingredient: Ingredient) {
    setCreated((created) => [...created, ingredient])
    setRows((rows) => [
      ...rows,
      { ingredientId: ingredient.id, amount: '', unit: ingredient.default_unit },
    ])
    setAddedId(ingredient.id)
  }

  const hasInvalidAmount = rows.some((row) => parseAmount(row.amount) === undefined)

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    save.mutate(
      {
        name,
        description,
        image,
        // Steps that were added but left empty are dropped.
        steps: steps
          .map(({ title, text }) => ({ title: title.trim(), text: text.trim() }))
          .filter(({ title, text }) => title || text),
        duration_minutes: toNumber(duration),
        calories: toNumber(calories),
        protein: toNumber(protein),
        ingredients: rows.map((row) => {
          const amount = parseAmount(row.amount) ?? null
          return {
            ingredient_id: row.ingredientId,
            amount,
            unit: amount === null ? null : row.unit,
          }
        }),
      },
      { onSuccess: () => navigate(recipe ? `/recipes/${recipe.id}` : '/recipes') },
    )
  }

  const pending = save.isPending || archive.isPending || remove.isPending
  const failed = save.isError || archive.isError || remove.isError

  return (
    <form onSubmit={handleSubmit} className="grid gap-5">
      <ImageField path={recipe?.image_path ?? null} value={image} onChange={setImage} />
      <div className="grid gap-2">
        <Label htmlFor="name">Name</Label>
        <Input
          id="name"
          required
          pattern=".*\S.*"
          title="Bitte gib einen Namen ein."
          autoComplete="off"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="description">Beschreibung</Label>
        <Textarea
          id="description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <NumberField id="duration" label="Minuten" min={1} value={duration} onChange={setDuration} />
        <NumberField id="calories" label="kcal" min={1} value={calories} onChange={setCalories} />
        <NumberField
          id="protein"
          label="Protein (g)"
          min={0}
          step={0.1}
          value={protein}
          onChange={setProtein}
        />
      </div>
      <p className="-mt-3 text-sm text-muted-foreground">Nährwerte pro Portion</p>
      <section aria-labelledby="ingredients-heading" className="grid gap-2">
        <h2 id="ingredients-heading" className="text-sm font-medium">
          Zutaten für 2 Portionen
        </h2>
        {rows.length > 0 && (
          <ul className="divide-y">
            {rows.map((row) => {
              const label = findIngredient(row.ingredientId)?.name ?? 'Unbekannte Zutat'
              return (
                <li key={row.ingredientId} className="flex items-center gap-2 py-2">
                  <span className="min-w-0 flex-1 wrap-break-word hyphens-auto">{label}</span>
                  <Input
                    aria-label={`Menge ${label}`}
                    aria-invalid={parseAmount(row.amount) === undefined}
                    inputMode="decimal"
                    autoComplete="off"
                    className="w-18"
                    autoFocus={row.ingredientId === addedId}
                    value={row.amount}
                    onChange={(event) => updateRow(row.ingredientId, { amount: event.target.value })}
                  />
                  <UnitSelect
                    aria-label={`Einheit ${label}`}
                    className="w-28"
                    value={row.unit}
                    onChange={(unit) => updateRow(row.ingredientId, { unit })}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    aria-label={`${label} entfernen`}
                    className="-mr-2 h-11 w-9 text-muted-foreground"
                    onClick={() =>
                      setRows((rows) => rows.filter((r) => r.ingredientId !== row.ingredientId))
                    }
                  >
                    <X aria-hidden />
                  </Button>
                </li>
              )
            })}
          </ul>
        )}
        {hasInvalidAmount && (
          <ErrorText>{AMOUNT_ERROR}</ErrorText>
        )}
        <IngredientPicker
          ingredients={ingredients}
          categories={categories}
          excludedIds={rows.map((row) => row.ingredientId)}
          onPick={addIngredient}
        />
      </section>
      <RecipeStepsField steps={steps} onChange={setSteps} />
      {failed && <ErrorText>{CONNECTION_ERROR}</ErrorText>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="h-11 flex-1" disabled={pending || hasInvalidAmount}>
          {save.isPending ? 'Speichert …' : 'Speichern'}
        </Button>
        {recipe && (
          <Button
            type="button"
            variant="outline"
            className="h-11"
            disabled={pending}
            onClick={() =>
              archive.mutate(
                { id: recipe.id, archived: !recipe.archived_at },
                { onSuccess: () => navigate('/recipes') },
              )
            }
          >
            {recipe.archived_at ? 'Wiederherstellen' : 'Archivieren'}
          </Button>
        )}
        {/* Only from the archive, because it takes the past weeks with it. */}
        {recipe?.archived_at && (
          <DeleteButton
            title="Rezept endgültig löschen?"
            description={`„${recipe.name}“ verschwindet auch aus allen vergangenen und geplanten Wochen. Was schon auf der Einkaufsliste steht, bleibt dort.`}
            disabled={pending}
            onConfirm={() =>
              remove.mutate(recipe, { onSuccess: () => navigate('/recipes') })
            }
          />
        )}
      </div>
    </form>
  )
}

interface NumberFieldProps {
  id: string
  label: string
  min: number
  step?: number
  value: string
  onChange: (value: string) => void
}

function NumberField({ id, label, onChange, ...props }: NumberFieldProps) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="number"
        inputMode="decimal"
        max={9999}
        autoComplete="off"
        onChange={(event) => onChange(event.target.value)}
        {...props}
      />
    </div>
  )
}
