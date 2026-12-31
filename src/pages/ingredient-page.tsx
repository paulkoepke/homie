import { useQuery } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { CategorySelect, UnitSelect } from '@/components/catalog-selects'
import { DeleteButton } from '@/components/delete-button'
import { ErrorText } from '@/components/error-text'
import { PageHeader } from '@/components/page-header'
import { QueryStatus } from '@/components/query-status'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  categoriesQuery,
  type Category,
  describeError,
  type Ingredient,
  type IngredientInput,
  ingredientsQuery,
  useDeleteIngredient,
  useSaveIngredient,
} from '@/lib/catalog'

/** Creates an ingredient, or edits the one from the URL. */
export function IngredientPage() {
  const { id } = useParams()
  const ingredients = useQuery(ingredientsQuery)
  const categories = useQuery(categoriesQuery)
  const ingredient = ingredients.data?.find((ingredient) => ingredient.id === id)

  return (
    <>
      <PageHeader title={id ? 'Zutat' : 'Neue Zutat'} backTo="/ingredients" />
      {!ingredients.data || !categories.data ? (
        <QueryStatus queries={[ingredients, categories]} />
      ) : id && !ingredient ? (
        <p>Diese Zutat gibt es nicht mehr.</p>
      ) : (
        <IngredientForm key={id} ingredient={ingredient} categories={categories.data} />
      )}
    </>
  )
}

interface IngredientFormProps {
  ingredient?: Ingredient
  categories: Category[]
}

function IngredientForm({ ingredient, categories }: IngredientFormProps) {
  const navigate = useNavigate()
  const save = useSaveIngredient(ingredient?.id)
  const remove = useDeleteIngredient()
  const [input, setInput] = useState<IngredientInput>({
    name: ingredient?.name ?? '',
    category_id: ingredient?.category_id ?? '',
    default_unit: ingredient ? ingredient.default_unit : 'piece',
    is_pantry: ingredient?.is_pantry ?? false,
  })
  const update = (change: Partial<IngredientInput>) => setInput((input) => ({ ...input, ...change }))
  const goBack = () => navigate('/ingredients')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    remove.reset()
    save.mutate({ ...input, name: input.name.trim() }, { onSuccess: goBack })
  }

  const pending = save.isPending || remove.isPending
  const error = save.error ?? remove.error

  return (
    <form onSubmit={handleSubmit} className="grid gap-5">
      <div className="grid gap-2">
        <Label htmlFor="name">Name</Label>
        <Input
          id="name"
          required
          pattern=".*\S.*"
          title="Bitte gib einen Namen ein."
          autoComplete="off"
          value={input.name}
          onChange={(event) => update({ name: event.target.value })}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="category">Abteilung</Label>
        <CategorySelect
          id="category"
          className="w-full"
          categories={categories}
          value={input.category_id}
          onChange={(category_id) => update({ category_id })}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="unit">Übliche Einheit</Label>
        <UnitSelect
          id="unit"
          className="w-full"
          value={input.default_unit}
          onChange={(default_unit) => update({ default_unit })}
        />
      </div>
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          className="size-5 shrink-0 accent-primary"
          checked={input.is_pantry}
          onChange={(event) => update({ is_pantry: event.target.checked })}
        />
        <span>
          Vorrat
          <span className="block text-sm text-muted-foreground">
            Ist meist zu Hause und beim Hinzufügen zur Liste abgewählt.
          </span>
        </span>
      </label>
      {error && <ErrorText>{describeError(error)}</ErrorText>}
      <div className="flex gap-2">
        <Button type="submit" className="h-11 flex-1" disabled={pending}>
          Speichern
        </Button>
        {ingredient && (
          <DeleteButton
            title="Zutat löschen?"
            description={`„${ingredient.name}“ wird aus dem Katalog entfernt.`}
            disabled={pending}
            onConfirm={() => {
              save.reset()
              remove.mutate(ingredient.id, { onSuccess: goBack })
            }}
          />
        )}
      </div>
    </form>
  )
}
