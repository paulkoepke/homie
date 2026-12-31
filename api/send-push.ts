import { timingSafeEqual } from 'node:crypto'
import { type PushSubscription, sendNotification } from 'web-push'

const { VITE_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, PUSH_SECRET } = process.env

/** What private.send_due_reminders() and private.push_chat_message() send. public/push-worker.js shows the notification. */
interface PushRequest {
  notification: { title: string; body: string; tag: string; renotify?: boolean; url: string }
  subscriptions: PushSubscription[]
  /** For how many seconds a device that is offline can still get it. */
  ttl: number
}

function isAuthorized(request: Request): boolean {
  const given = Buffer.from(request.headers.get('authorization') ?? '')
  const expected = Buffer.from(`Bearer ${PUSH_SECRET}`)
  return Boolean(PUSH_SECRET) && given.length === expected.length && timingSafeEqual(given, expected)
}

/** Sends a notification and returns the devices that no longer accept any. */
export async function POST(request: Request): Promise<Response> {
  if (!isAuthorized(request)) return new Response(null, { status: 401 })
  if (!VITE_VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
    return new Response('Missing VAPID keys', { status: 500 })
  }
  const vapidDetails = {
    // Lets push services contact the sender.
    subject: `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL ?? 'example.com'}`,
    publicKey: VITE_VAPID_PUBLIC_KEY,
    privateKey: VAPID_PRIVATE_KEY,
  }
  const { notification, subscriptions, ttl } = (await request.json()) as PushRequest
  const payload = JSON.stringify(notification)

  const results = await Promise.allSettled(
    subscriptions.map((subscription) =>
      sendNotification(subscription, payload, { vapidDetails, TTL: ttl, urgency: 'high' }),
    ),
  )
  const gone: string[] = []
  results.forEach((result, index) => {
    if (result.status === 'fulfilled') return
    const { statusCode } = result.reason as { statusCode?: number }
    if (statusCode === 404 || statusCode === 410) gone.push(subscriptions[index].endpoint)
    else console.error('Push failed', statusCode, result.reason)
  })
  return Response.json({ gone })
}
