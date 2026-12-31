import { expect, test, vi } from 'vitest'
import { lastSeenText } from '@/lib/admin'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))

test('says when someone was last online', () => {
  const now = new Date(2027, 0, 1, 9, 0)
  const seen = (...at: [number, number, number, number, number]) =>
    lastSeenText(new Date(...at).toISOString(), now)
  expect(seen(2027, 0, 1, 8, 5)).toBe('zuletzt heute, 08:05')
  expect(seen(2026, 11, 31, 23, 59)).toBe('zuletzt gestern, 23:59')
  expect(seen(2026, 11, 30, 14, 32)).toBe('zuletzt 30.12.2026, 14:32')
  expect(lastSeenText(null, now)).toBe('noch nie online')
})
