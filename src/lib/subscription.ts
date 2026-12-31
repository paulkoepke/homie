import { addDays, addInterval, type RepeatUnit } from '@/lib/dates'
import type { Row } from '@/lib/row'

export type SubscriptionRow = Row<'subscriptions'>
export type SubscriptionPrice = Row<'subscription_prices'>
/** Paid every month, with all prices it had. */
export type Subscription = SubscriptionRow & { subscription_prices: SubscriptionPrice[] }

/** A change to the subscriptions that can be stored and sent later. */
export type SubscriptionChange =
  | { type: 'save'; subscription: SubscriptionRow; price?: SubscriptionPrice }
  | { type: 'delete'; id: string }
  | { type: 'delete-price'; id: string }

/** Applying a change twice gives the same result as applying it once. */
export function applySubscriptionChange(
  subscriptions: Subscription[],
  change: SubscriptionChange,
): Subscription[] {
  switch (change.type) {
    case 'save': {
      const { subscription, price } = change
      const known = subscriptions.find(({ id }) => id === subscription.id)
      const prices = known?.subscription_prices ?? []
      const saved = {
        ...subscription,
        subscription_prices: price
          ? [...prices.filter(({ id }) => id !== price.id), price]
          : prices,
      }
      return known
        ? subscriptions.map((other) => (other === known ? saved : other))
        : [...subscriptions, saved]
    }
    case 'delete':
      return subscriptions.filter(({ id }) => id !== change.id)
    case 'delete-price':
      return subscriptions.map((subscription) => ({
        ...subscription,
        subscription_prices: subscription.subscription_prices.filter(({ id }) => id !== change.id),
      }))
  }
}

/** The price per month on a day. The first one also counts for the time before it. */
export function priceOn({ subscription_prices }: Subscription, date: string): number {
  const sorted = subscription_prices.toSorted(
    (a, b) => a.date.localeCompare(b.date) || a.created_at.localeCompare(b.created_at),
  )
  return (sorted.findLast((price) => price.date <= date) ?? sorted.at(0))?.amount ?? 0
}

/** What was paid up to today: on the first day and then every month until the end. */
export function totalPaid(subscription: Subscription, today: string): number {
  const { start_date, end_date } = subscription
  let cents = 0
  let date = start_date
  // Counted from the start, so that the 31st comes back after a shorter month.
  for (let count = 1; date <= today; count++) {
    cents += Math.round(priceOn(subscription, date) * 100)
    date = addInterval(start_date, count, 'month')
    // The last day belongs to the month that is already paid.
    if (end_date && date >= end_date) break
  }
  return cents / 100
}

/** The last day of the subscription still counts. */
export const isEnded = ({ end_date }: SubscriptionRow, today: string) =>
  end_date !== null && end_date < today

/** What all subscriptions that run today cost per month. */
export function monthlyTotal(subscriptions: Subscription[], today: string): number {
  const cents = subscriptions
    .filter((subscription) => subscription.start_date <= today && !isEnded(subscription, today))
    .reduce((sum, subscription) => sum + Math.round(priceOn(subscription, today) * 100), 0)
  return cents / 100
}

type Terms = Pick<
  SubscriptionRow,
  'start_date' | 'notice_count' | 'notice_unit' | 'term_months' | 'renewal_months'
>

/** The next last day when cancelling now, and until when that has to be done. */
export function nextCancellation(terms: Terms, today: string): { end: string; deadline: string } {
  const { start_date, notice_count, notice_unit, term_months, renewal_months } = terms
  for (let months = term_months ?? renewal_months; ; months += renewal_months) {
    // The first day that would not be paid any more.
    const renewal = addInterval(start_date, months, 'month')
    const deadline = addDays(addInterval(renewal, -notice_count, notice_unit), -1)
    if (deadline >= today) return { end: addDays(renewal, -1), deadline }
  }
}

const noticeLabels: Record<RepeatUnit, [one: string, many: string]> = {
  day: ['Tag', 'Tage'],
  week: ['Woche', 'Wochen'],
  month: ['Monat', 'Monate'],
  year: ['Jahr', 'Jahre'],
}

export const noticeUnitLabel = (count: number, unit: RepeatUnit) =>
  noticeLabels[unit][count === 1 ? 0 : 1]
