import { expect, it } from 'vitest'
import { type PhotonResponse, pickAddress } from './geocode'

const address = { street: 'Hauptstr.', house_number: '7', postal_code: '12345', city: 'Musterstadt' }
const feature = (type: string, postcode: string): PhotonResponse['features'][number] => ({
  properties: { type, countrycode: 'DE', postcode, city: 'Musterstadt' },
  geometry: { coordinates: [6.96, 50.94] },
})

it('takes a house or street in the right town', () => {
  const place = { name: 'eurer Adresse', latitude: 50.94, longitude: 6.96 }
  expect(pickAddress({ features: [feature('house', '12345')] }, address)).toEqual(place)
  expect(
    pickAddress({ features: [feature('street', '12345')] }, { ...address, postal_code: '' }),
  ).toEqual(place)
})

it('rejects other towns, whole cities and no results', () => {
  const features = [feature('house', '10115'), feature('city', '12345')]
  expect(pickAddress({ features }, address)).toBeNull()
  expect(pickAddress({ features: [] }, address)).toBeNull()
})
