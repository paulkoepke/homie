import { expect, it } from 'vitest'
import { formatAddress, mapsUrl } from '@/lib/address'

const address = { street: 'Hauptstr.', house_number: '1', postal_code: '12345', city: 'Berlin' }
const empty = { street: '', house_number: '', postal_code: '', city: '' }

it('formats only the known parts', () => {
  expect(formatAddress(address)).toBe('Hauptstr. 1\n12345 Berlin')
  expect(formatAddress({ ...empty, city: 'Berlin' })).toBe('Berlin')
  expect(formatAddress({ ...empty, street: 'Am Markt' })).toBe('Am Markt')
  expect(formatAddress(empty)).toBe('')
})

it('puts the address in one line for maps', () => {
  expect(mapsUrl(address, 'iPhone')).toBe(
    'https://maps.apple.com/?q=Hauptstr.%201%2C%2012345%20Berlin',
  )
  expect(mapsUrl({ ...empty, city: 'Berlin' }, 'Android')).toBe(
    'https://www.google.com/maps/search/?api=1&query=Berlin',
  )
})
