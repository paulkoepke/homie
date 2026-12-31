import { queryOptions, useMutation } from '@tanstack/react-query'
import { pendingChanges, registerOfflineChanges } from '@/lib/offline-changes'
import {
  applySubscriptionChange,
  type Subscription,
  type SubscriptionChange,
} from '@/lib/subscription'
import { supabase } from '@/lib/supabase'

export const SUBSCRIPTIONS_KEY = ['subscriptions']

/** All subscriptions with their prices. */
export const subscriptionsQuery = queryOptions({
  queryKey: SUBSCRIPTIONS_KEY,
  queryFn: async (): Promise<Subscription[]> => {
    const { data } = await supabase
      .from('subscriptions')
      .select('*, subscription_prices (*)')
      .throwOnError()
    // Without this, a reload would undo pending changes on the screen.
    return pendingChanges<SubscriptionChange>(SUBSCRIPTIONS_KEY).reduce(
      applySubscriptionChange,
      data,
    )
  },
})

async function sendChange(change: SubscriptionChange): Promise<void> {
  switch (change.type) {
    case 'save':
      await supabase.from('subscriptions').upsert(change.subscription).throwOnError()
      if (change.price) {
        await supabase.from('subscription_prices').upsert(change.price).throwOnError()
      }
      break
    case 'delete':
      await supabase.from('subscriptions').delete().eq('id', change.id).throwOnError()
      break
    case 'delete-price':
      await supabase.from('subscription_prices').delete().eq('id', change.id).throwOnError()
      break
  }
}

registerOfflineChanges({
  key: SUBSCRIPTIONS_KEY,
  applyChange: applySubscriptionChange,
  sendChange,
})

/** Changes the subscriptions. Shows at once and is sent when there is a connection. */
export function useChangeSubscriptions() {
  return useMutation<void, Error, SubscriptionChange>({ mutationKey: SUBSCRIPTIONS_KEY })
}
