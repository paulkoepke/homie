import { queryOptions, useMutation } from '@tanstack/react-query'
import { CONNECTION_ERROR } from '@/lib/messages'
import { Constants } from '@/lib/database.types'
import { queryClient } from '@/lib/query-client'
import { deleteImage, uploadImage } from '@/lib/images'
import type { Row } from '@/lib/row'
import { supabase } from '@/lib/supabase'
import type { Unit } from '@/lib/units'

export type Category = Row<'categories'>
export type Ingredient = Row<'ingredients'>
export type IngredientInput = Pick<
  Ingredient,
  'name' | 'category_id' | 'default_unit' | 'is_pantry'
>

export interface RecipeStep {
  title: string
  text: string
}

export interface RecipeInput {
  name: string
  description: string
  steps: RecipeStep[]
  duration_minutes: number | null
  /** In kcal per serving. */
  calories: number | null
  /** In grams per serving. */
  protein: number | null
  ingredients: { ingredient_id: string; amount: number | null; unit: Unit | null }[]
  /** A new picture, null to remove it, undefined to keep the current one. */
  image: Blob | null | undefined
}

/** Decides which sections a shopping list has. */
export type ListKind = Category['list']

export const listKinds = Constants.public.Enums.shopping_list

export const isListKind = (text: string | undefined): text is ListKind =>
  listKinds.some((kind) => kind === text)

export const kindLabels: Record<ListKind, string> = {
  supermarket: 'Supermarkt',
  drugstore: 'Drogerie',
  hardware_store: 'Baumarkt',
  other: 'Ohne Abteilungen',
}

/** Lists of the other kind only have the fallback section, which is not shown. */
export const hasSections = (kind: ListKind) => kind !== 'other'

export const categoriesQuery = queryOptions({
  queryKey: ['categories'],
  queryFn: async () => {
    const { data } = await supabase
      .from('categories')
      .select()
      .order('list')
      .order('sort_order')
      .throwOnError()
    return data
  },
})

export const ingredientsQuery = queryOptions({
  queryKey: ['ingredients'],
  queryFn: async () => {
    const { data } = await supabase.from('ingredients').select().throwOnError()
    return data.sort((a, b) => a.name.localeCompare(b.name, 'de'))
  },
})

/** All recipes, archived ones included: past weeks still show them. */
export const recipesQuery = queryOptions({
  queryKey: ['recipes'],
  queryFn: async () => {
    const { data } = await supabase
      .from('recipes')
      .select(
        'id, name, description, image_path, back_image_path, archived_at, steps, duration_minutes, calories, protein, recipe_ingredients (ingredient_id, amount, unit)',
      )
      .order('sort_order', { referencedTable: 'recipe_ingredients' })
      .throwOnError()
    return data.sort((a, b) => a.name.localeCompare(b.name, 'de'))
  },
})

export type Recipe = Awaited<ReturnType<NonNullable<typeof recipesQuery.queryFn>>>[number]

/** The steps in order. Recipes stored on the device by an older version of the app have none. */
export const recipeSteps = (recipe: Recipe) => (recipe.steps ?? []) as unknown as RecipeStep[]

const refreshIngredients = () =>
  queryClient.invalidateQueries({ queryKey: ingredientsQuery.queryKey })
const refreshRecipes = () => queryClient.invalidateQueries({ queryKey: recipesQuery.queryKey })

/** Creates an ingredient, or updates the one with the given id. */
export function useSaveIngredient(id?: string) {
  return useMutation({
    mutationFn: async (input: IngredientInput) => {
      const table = supabase.from('ingredients')
      const { data } = await (id ? table.update(input).eq('id', id) : table.insert(input))
        .select()
        .single()
        .throwOnError()
      return data
    },
    onSuccess: refreshIngredients,
  })
}

export function useDeleteIngredient() {
  return useMutation({
    mutationFn: async (id: string) => {
      await supabase.from('ingredients').delete().eq('id', id).throwOnError()
    },
    onSuccess: refreshIngredients,
  })
}

/** Creates a recipe, or updates the given one. */
export function useSaveRecipe(recipe?: Recipe) {
  return useMutation({
    mutationFn: async (input: RecipeInput) => {
      const newPath = input.image ? await uploadImage(input.image) : undefined
      try {
        await supabase
          .rpc('save_recipe', {
            p_id: recipe?.id,
            p_name: input.name,
            p_description: input.description,
            p_ingredients: input.ingredients,
            p_image_path: input.image === null ? '' : newPath,
            p_details: {
              steps: input.steps.map(({ title, text }) => ({ title, text })),
              duration_minutes: input.duration_minutes,
              calories: input.calories,
              protein: input.protein,
            },
          })
          .throwOnError()
      } catch (error) {
        if (newPath) void deleteImage(newPath)
        throw error
      }
      if (input.image !== undefined && recipe?.image_path) void deleteImage(recipe.image_path)
    },
    onSuccess: refreshRecipes,
  })
}

/** Archives a recipe, or brings it back. */
export function useArchiveRecipe() {
  return useMutation({
    mutationFn: async ({ id, archived }: { id: string; archived: boolean }) => {
      await supabase
        .from('recipes')
        .update({ archived_at: archived ? new Date().toISOString() : null })
        .eq('id', id)
        .throwOnError()
    },
    onSuccess: refreshRecipes,
  })
}

export function useDeleteRecipe() {
  return useMutation({
    mutationFn: async ({ id, image_path, back_image_path }: Recipe) => {
      await supabase.from('recipes').delete().eq('id', id).throwOnError()
      for (const path of [image_path, back_image_path]) if (path) void deleteImage(path)
    },
    onSuccess: refreshRecipes,
  })
}

/** Saves the order of the sections of one list. */
export function useReorderCategories() {
  return useMutation({
    mutationFn: async (ids: string[]) => {
      await supabase.rpc('reorder_categories', { p_ids: ids }).throwOnError()
    },
    onMutate: (ids) => {
      queryClient.setQueryData(categoriesQuery.queryKey, (categories) =>
        categories
          ?.map((category) =>
            ids.includes(category.id)
              ? { ...category, sort_order: (ids.indexOf(category.id) + 1) * 10 }
              : category,
          )
          .sort((a, b) => a.sort_order - b.sort_order),
      )
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: categoriesQuery.queryKey }),
  })
}

/** German message for a failed save or delete. */
export function describeError(error: unknown): string {
  const code = error instanceof Object && 'code' in error ? error.code : undefined
  if (code === '23505') return 'Eine Zutat mit diesem Namen gibt es schon.'
  if (code === '23503') return 'Die Zutat wird noch in einem Rezept verwendet, vielleicht in einem archivierten.'
  return CONNECTION_ERROR
}
