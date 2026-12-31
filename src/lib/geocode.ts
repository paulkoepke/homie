import { queryOptions } from '@tanstack/react-query'
import { type Address, formatAddress } from '@/lib/address'
import { FUEL_KEY } from '@/lib/fuel'
import type { Place } from '@/lib/weather'

export interface PhotonResponse {
  features: {
    properties: { type: string; countrycode?: string; postcode?: string; city?: string }
    /** Longitude first. */
    geometry: { coordinates: [number, number] }
  }[]
}

/** The first result that is really in the street's town, as the search also returns similar addresses. */
export function pickAddress({ features }: PhotonResponse, address: Address): Place | null {
  const found = features.find(
    ({ properties: { type, countrycode, postcode, city } }) =>
      countrycode === 'DE' &&
      (type === 'house' || type === 'street') &&
      (address.postal_code
        ? postcode === address.postal_code
        : city?.toLowerCase() === address.city.toLowerCase()),
  )
  if (!found) return null
  const [longitude, latitude] = found.geometry.coordinates
  return { name: 'eurer Adresse', latitude, longitude }
}

/** Where the street of the home is, null if it is not found. Sends the address to Photon once. */
export const addressPlaceQuery = (address: Address) => {
  const { street, house_number, postal_code, city } = address
  return queryOptions({
    queryKey: [FUEL_KEY, 'address', street, house_number, postal_code, city],
    staleTime: Infinity,
    enabled: Boolean(street && (postal_code || city)),
    retry: 1,
    queryFn: async () => {
      const params = new URLSearchParams({
        q: formatAddress(address).replace('\n', ', '),
        limit: '5',
        lang: 'de',
      })
      const response = await fetch(`https://photon.komoot.io/api/?${params}`)
      if (!response.ok) throw new Error(`Photon answered with ${response.status}`)
      return pickAddress((await response.json()) as PhotonResponse, address)
    },
  })
}
