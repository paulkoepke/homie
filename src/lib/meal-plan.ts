import { queryOptions, useMutation } from '@tanstack/react-query'
import { type AutoPlan, pickMeals } from '@/lib/auto-plan'
import { addDays, toDateString } from '@/lib/dates'
import { queryClient } from '@/lib/query-client'
import { supabase } from '@/lib/supabase'

const MEAL_PLAN_KEY = ['meal_plan']

/** The meals of the week that starts on the given Monday. */
export const mealPlanQuery = (monday: string) =>
  queryOptions({
    queryKey: [...MEAL_PLAN_KEY, monday],
    queryFn: async () => {
      const { data } = await supabase
        .from('meal_plan')
        .select('id, date, recipe_id')
        .gte('date', monday)
        .lte('date', addDays(monday, 6))
        .throwOnError()
      return data
    },
  })

/** The next planned meals, today included. */
export const upcomingMealsQuery = queryOptions({
  queryKey: [...MEAL_PLAN_KEY, 'upcoming'],
  queryFn: async () => {
    const { data } = await supabase
      .from('meal_plan')
      .select('id, date, recipe_id')
      .gte('date', toDateString(new Date()))
      .order('date')
      // More than one, so that there still is a next one offline tomorrow.
      .limit(7)
      .throwOnError()
    return data
  },
})

export interface Meal {
  id: string
  date: string
  recipe_id: string
}

const refresh = () => queryClient.invalidateQueries({ queryKey: MEAL_PLAN_KEY })

export function useSetMeal() {
  return useMutation({
    mutationFn: async (meal: { date: string; recipe_id: string }) => {
      await supabase.from('meal_plan').upsert(meal, { onConflict: 'household_id,date' }).throwOnError()
    },
    onSuccess: refresh,
  })
}

/** Plans the free days with recipes that were not planned for a while. A day that got a meal on another device meanwhile keeps it. */
export function useFillMeals() {
  return useMutation({
    mutationFn: async (options: AutoPlan) => {
      // The latest ones, in case there are more than one request returns.
      const { data: history } = await supabase
        .from('meal_plan')
        .select('date, recipe_id')
        .order('date', { ascending: false })
        .throwOnError()
      await supabase
        .from('meal_plan')
        .upsert(pickMeals(options, history), { onConflict: 'household_id,date', ignoreDuplicates: true })
        .throwOnError()
    },
    onSuccess: refresh,
  })
}

export function useRemoveMeal() {
  return useMutation({
    mutationFn: async (id: string) => {
      await supabase.from('meal_plan').delete().eq('id', id).throwOnError()
    },
    onSuccess: refresh,
  })
}
