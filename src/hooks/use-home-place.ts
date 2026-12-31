import { useQuery } from '@tanstack/react-query'
import { addressPlaceQuery } from '@/lib/geocode'
import { homeQuery } from '@/lib/homes'
import { placeQuery } from '@/lib/weather'

const NO_ADDRESS = { street: '', house_number: '', postal_code: '', city: '' }

/** The coordinates of the address of the home, or the middle of its city if the street is not found. */
export function useHomePlace(enabled: boolean) {
  const home = useQuery(homeQuery)
  const address = home.data ?? NO_ADDRESS
  const exactQuery = addressPlaceQuery(address)
  const exact = useQuery({ ...exactQuery, enabled: enabled && exactQuery.enabled === true })
  const needsCity = !address.street || exact.data === null || exact.isError
  const cityQuery = placeQuery(address)
  const city = useQuery({
    ...cityQuery,
    enabled: enabled && needsCity && cityQuery.enabled === true,
  })
  return { home, place: exact.data ? exact : city, isExact: Boolean(exact.data) }
}
