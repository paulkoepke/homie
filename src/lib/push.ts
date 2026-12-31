import { supabase } from '@/lib/supabase'

export type PushStatus = 'unsupported' | 'blocked' | 'off' | 'on'

// The dev server has no service worker, so notifications get one of their own.
if (import.meta.env.DEV) void navigator.serviceWorker?.register('/push-worker.js')

// Safari on iPhone only has the push API in the installed app.
const isSupported = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

async function getSubscription(): Promise<PushSubscription | null> {
  if (!isSupported()) return null
  const registration = await navigator.serviceWorker.getRegistration()
  return (await registration?.pushManager.getSubscription()) ?? null
}

export async function getPushStatus(): Promise<PushStatus> {
  if (!isSupported()) return 'unsupported'
  if (Notification.permission === 'denied') return 'blocked'
  return (await getSubscription()) ? 'on' : 'off'
}

async function saveSubscription(subscription: PushSubscription): Promise<void> {
  const { endpoint, keys } = subscription.toJSON()
  await supabase
    .from('push_subscriptions')
    .upsert({ endpoint: endpoint!, p256dh: keys!.p256dh, auth: keys!.auth })
    .throwOnError()
}

/** Has to be called from a tap, or Safari does not ask for permission. */
export async function turnOnPush(): Promise<void> {
  if ((await Notification.requestPermission()) !== 'granted') return
  const registration = await navigator.serviceWorker.ready
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: import.meta.env.VITE_VAPID_PUBLIC_KEY,
  })
  try {
    await saveSubscription(subscription)
  } catch (error) {
    // Otherwise it would look turned on without ever getting anything.
    await subscription.unsubscribe()
    throw error
  }
}

export async function turnOffPush(): Promise<void> {
  const subscription = await getSubscription()
  if (!subscription) return
  await subscription.unsubscribe()
  await supabase
    .from('push_subscriptions')
    .delete()
    .eq('endpoint', subscription.endpoint)
    .throwOnError()
}

/** Browsers may replace a subscription at any time, so it is saved at every start. */
export async function refreshSubscription(): Promise<void> {
  const subscription = await getSubscription()
  if (subscription) await saveSubscription(subscription)
}
