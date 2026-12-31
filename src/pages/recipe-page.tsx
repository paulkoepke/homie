import { useQuery } from '@tanstack/react-query'
import { Pencil } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router'
import { PageHeader } from '@/components/page-header'
import { QueryStatus } from '@/components/query-status'
import { RecipePictures } from '@/components/recipe-pictures'
import { Button } from '@/components/ui/button'
import {
  type Ingredient,
  ingredientsQuery,
  type Recipe,
  recipesQuery,
  recipeSteps,
} from '@/lib/catalog'
import { formatAmount, formatQuantity } from '@/lib/units'

/** Shows a recipe for cooking. */
export function RecipePage() {
  const { id } = useParams()
  const { state } = useLocation() as { state: { backTo?: string } | null }
  const recipes = useQuery(recipesQuery)
  const ingredients = useQuery(ingredientsQuery)
  const recipe = recipes.data?.find((recipe) => recipe.id === id)

  return (
    <>
      <PageHeader
        title="Rezept"
        backTo={state?.backTo ?? '/recipes'}
        action={
          recipe && (
            <Button asChild variant="ghost" className="-mr-3 size-11">
              <Link to={`/recipes/${recipe.id}/edit`} aria-label="Rezept bearbeiten">
                <Pencil aria-hidden className="size-5" />
              </Link>
            </Button>
          )
        }
      />
      {!recipes.data || !ingredients.data ? (
        <QueryStatus queries={[recipes, ingredients]} />
      ) : recipe ? (
        <RecipeView recipe={recipe} ingredients={ingredients.data} />
      ) : (
        <p>Dieses Rezept gibt es nicht mehr.</p>
      )}
    </>
  )
}

function RecipeView({ recipe, ingredients }: { recipe: Recipe; ingredients: Ingredient[] }) {
  const steps = recipeSteps(recipe)
  const facts = [
    recipe.duration_minutes && `${recipe.duration_minutes} Min.`,
    recipe.calories && `${recipe.calories} kcal`,
    recipe.protein && `${formatAmount(recipe.protein)} g Protein`,
  ].filter(Boolean)

  // Recipes stored on the device by an older version of the app have no back.
  const pictures = [
    { path: recipe.image_path, label: 'Vorderseite' },
    { path: recipe.back_image_path, label: 'Rückseite' },
  ].flatMap(({ path, label }) => (path ? [{ path, label }] : []))

  return (
    <article className="grid gap-6">
      {pictures.length > 0 && <RecipePictures pictures={pictures} />}
      <div className="grid gap-2">
        <h2 className="font-heading text-2xl leading-tight font-medium wrap-break-word">
          {recipe.name}
        </h2>
        {recipe.description && <p className="whitespace-pre-line">{recipe.description}</p>}
        {facts.length > 0 && (
          <p className="text-sm text-muted-foreground">
            {facts.join(' · ')}
            {(recipe.calories || recipe.protein) && ' pro Portion'}
          </p>
        )}
      </div>
      {recipe.recipe_ingredients.length > 0 && (
        <section aria-labelledby="ingredients-heading" className="grid gap-2">
          <h3 id="ingredients-heading" className="font-heading text-xl font-medium">
            Zutaten für 2 Portionen
          </h3>
          <ul className="divide-y rounded-xl border bg-card px-4">
            {recipe.recipe_ingredients.map(({ ingredient_id, amount, unit }) => (
              <li key={ingredient_id} className="flex justify-between gap-4 py-2">
                <span className="min-w-0 wrap-break-word">
                  {ingredients.find(({ id }) => id === ingredient_id)?.name ?? 'Unbekannte Zutat'}
                </span>
                <span className="shrink-0 text-muted-foreground">
                  {formatQuantity({ amount, unit })}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {steps.length > 0 && (
        <section aria-labelledby="steps-heading" className="grid gap-4">
          <h3 id="steps-heading" className="font-heading text-xl font-medium">
            Zubereitung
          </h3>
          <ol className="grid gap-5">
            {steps.map((step, index) => (
              <li key={index} className="flex gap-3">
                <span
                  aria-hidden
                  className="grid size-8 shrink-0 place-items-center rounded-full bg-primary font-bold text-primary-foreground"
                >
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1 pt-0.5 text-lg leading-relaxed">
                  {step.title && <h4 className="font-bold">{step.title}</h4>}
                  <p className="whitespace-pre-line wrap-break-word">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}
    </article>
  )
}
