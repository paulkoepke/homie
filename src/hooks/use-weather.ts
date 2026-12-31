import { useQuery } from '@tanstack/react-query'
import { homeQuery } from '@/lib/homes'
import { placeQuery, weatherQuery } from '@/lib/weather'

/** The weather at the address of the home. */
export function useWeather() {
  const home = useQuery(homeQuery)
  const place = useQuery(placeQuery(home.data ?? { postal_code: '', city: '' }))
  const weather = useQuery(weatherQuery(place.data))
  return { home, place, weather }
}
