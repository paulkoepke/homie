import { expect, it } from 'vitest'
import {
  applySubscriptionChange,
  monthlyTotal,
  nextCancellation,
  priceOn,
  type Subscription,
  totalPaid,
} from './subscription'

const created_at = '2027-01-01T00:00:00Z'
const price = (id: string, date: string, amount: number) => ({
  id,
  subscription_id: 'music',
  date,
  amount,
  created_at,
})
const music: Subscription = {
  id: 'music',
  name: 'Musik',
  start_date: '2026-01-31',
  notice_count: 1,
  notice_unit: 'month',
  term_months: null,
  renewal_months: 1,
  end_date: null,
  created_at,
  subscription_prices: [price('b', '2026-04-01', 12.1), price('a', '2026-01-31', 10.99)],
}

it('adds up every month with the price of that time', () => {
  expect(totalPaid(music, '2026-01-30')).toBe(0)
  expect(totalPaid(music, '2026-01-31')).toBe(10.99)
  // February 28 and March 31 at the old price, April 30 at the new one.
  expect(totalPaid(music, '2026-04-29')).toBe(32.97)
  expect(totalPaid(music, '2026-04-30')).toBe(45.07)
})

it('stops at the end', () => {
  const ended = { ...music, start_date: '2026-01-01', end_date: '2026-02-28' }
  expect(totalPaid(ended, '2027-01-01')).toBe(21.98)
  expect(totalPaid({ ...ended, end_date: '2026-02-01' }, '2027-01-01')).toBe(10.99)
  expect(totalPaid({ ...ended, end_date: '2026-01-01' }, '2027-01-01')).toBe(10.99)
})

it('uses the first price before it as well', () => {
  expect(priceOn(music, '2025-01-01')).toBe(10.99)
  expect(priceOn(music, '2026-04-01')).toBe(12.1)
})

it('only counts what runs today per month', () => {
  const all = [
    music,
    { ...music, end_date: '2026-06-01' },
    { ...music, end_date: '2026-05-31' },
    { ...music, start_date: '2026-06-02' },
  ]
  expect(monthlyTotal(all, '2026-06-01')).toBe(24.2)
})

it('finds the next day it can end', () => {
  const terms = { ...music, start_date: '2026-01-01' }
  expect(nextCancellation(terms, '2026-05-31')).toEqual({ end: '2026-06-30', deadline: '2026-05-31' })
  expect(nextCancellation(terms, '2026-06-01')).toEqual({ end: '2026-07-31', deadline: '2026-06-30' })
  expect(nextCancellation({ ...terms, notice_count: 14, notice_unit: 'day' }, '2026-06-10')).toEqual({
    end: '2026-06-30',
    deadline: '2026-06-16',
  })
  expect(nextCancellation({ ...terms, notice_count: 0 }, '2026-06-30').end).toBe('2026-06-30')
})

it('waits for the first term and then renews', () => {
  const terms = { ...music, start_date: '2025-03-01', notice_count: 3, term_months: 24 }
  expect(nextCancellation(terms, '2026-05-01')).toEqual({ end: '2027-02-28', deadline: '2026-11-30' })
  expect(nextCancellation(terms, '2026-12-01').end).toBe('2027-03-31')
  expect(nextCancellation({ ...terms, renewal_months: 12 }, '2026-12-01').end).toBe('2028-02-29')
})

it('gives the same result when a change is applied twice', () => {
  const { subscription_prices: _, ...row } = music
  for (const change of [
    { type: 'save', subscription: { ...row, id: 'new' }, price: price('c', '2027-01-01', 5) },
    { type: 'save', subscription: { ...row, name: 'Neu' } },
    { type: 'save', subscription: row, price: price('a', '2026-01-31', 9.99) },
    { type: 'delete', id: 'music' },
    { type: 'delete-price', id: 'b' },
  ] as const) {
    const once = applySubscriptionChange([music], change)
    expect(once).not.toEqual([music])
    expect(applySubscriptionChange(once, change)).toEqual(once)
  }
})
