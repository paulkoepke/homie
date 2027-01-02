import { useEffect } from 'react'
import { APPOINTMENTS_KEY } from '@/lib/appointments'
import { CARS_KEY } from '@/lib/cars'
import { CHAT_KEY } from '@/lib/chat'
import { CONTACTS_KEY } from '@/lib/contacts'
import { COUNTDOWNS_KEY } from '@/lib/countdowns'
import { EXPENSES_KEY } from '@/lib/expenses'
import { HEALTH_KEY } from '@/lib/health-data'
import { HOUSING_KEY } from '@/lib/homes'
import { IDENTITY_DOCUMENTS_KEY } from '@/lib/identity-documents'
import { isQueued } from '@/lib/offline-changes'
import { METERS_KEY } from '@/lib/meters'
import { PETS_KEY } from '@/lib/pets'
import { queryClient, refreshData } from '@/lib/query-client'
import { LIST_KEY, SHOPPING_LISTS_KEY } from '@/lib/shopping'
import { SUBSCRIPTIONS_KEY } from '@/lib/subscriptions'
import { supabase } from '@/lib/supabase'
import { TODOS_KEY } from '@/lib/todos'
import { VACATIONS_KEY } from '@/lib/vacations'

const queryKeys: Record<string, string[]> = {
  categories: ['categories'],
  ingredients: ['ingredients'],
  recipes: ['recipes'],
  recipe_ingredients: ['recipes'],
  meal_plan: ['meal_plan'],
  shopping_lists: SHOPPING_LISTS_KEY,
  list_items: LIST_KEY,
  todo_lists: TODOS_KEY,
  todos: TODOS_KEY,
  appointments: APPOINTMENTS_KEY,
  pets: PETS_KEY,
  pet_weights: PETS_KEY,
  pet_treatments: PETS_KEY,
  pet_vaccinations: PETS_KEY,
  cars: CARS_KEY,
  homes: HOUSING_KEY,
  home_cost_types: HOUSING_KEY,
  home_costs: HOUSING_KEY,
  contacts: CONTACTS_KEY,
  expense_lists: EXPENSES_KEY,
  expense_members: EXPENSES_KEY,
  expenses: EXPENSES_KEY,
  countdowns: COUNTDOWNS_KEY,
  subscriptions: SUBSCRIPTIONS_KEY,
  subscription_prices: SUBSCRIPTIONS_KEY,
  identity_documents: IDENTITY_DOCUMENTS_KEY,
  meters: METERS_KEY,
  meter_readings: METERS_KEY,
  health_profiles: HEALTH_KEY,
  health_checks: HEALTH_KEY,
  vaccinations: HEALTH_KEY,
  vaccine_settings: HEALTH_KEY,
  chat_messages: CHAT_KEY,
  people: VACATIONS_KEY,
  vacation_allowances: VACATIONS_KEY,
  vacations: VACATIONS_KEY,
}

/** Reloads data that was changed on another device. */
export function useLiveUpdates() {
  useEffect(() => {
    const channel = supabase
      .channel('changes')
      .on('postgres_changes', { event: '*', schema: 'public' }, ({ table }) => {
        const key = queryKeys[table]
        // While own changes are being sent, the last one reloads the data.
        if (isQueued(key) && queryClient.isMutating({ mutationKey: key }) > 0) return
        void queryClient.invalidateQueries({ queryKey: key })
      })
      .subscribe((status) => {
        // Also after a lost connection, changes may have been missed meanwhile.
        if (status === 'SUBSCRIBED') void refreshData()
      })
    return () => void supabase.removeChannel(channel)
  }, [])
}
