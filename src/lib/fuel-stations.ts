import { queryOptions } from '@tanstack/react-query'
import { FUEL_KEY, FUEL_MAX_AGE_MS, type FuelStation } from '@/lib/fuel'
import { supabase } from '@/lib/supabase'
import type { Place } from '@/lib/weather'

/** The stations around a place, nearest first. Kept on the device and loaded again after half an hour. */
export const fuelStationsQuery = (place: Place | null | undefined) =>
  queryOptions({
    queryKey: [FUEL_KEY, 'stations', place?.latitude, place?.longitude],
    staleTime: FUEL_MAX_AGE_MS,
    enabled: Boolean(place),
    // Tankerkönig only allows one request per minute.
    retry: false,
    queryFn: async () => {
      const { data } = await supabase.auth.getSession()
      const params = new URLSearchParams({
        lat: String(place?.latitude),
        lng: String(place?.longitude),
      })
      const response = await fetch(`/api/fuel-stations?${params}`, {
        headers: { Authorization: `Bearer ${data.session?.access_token}` },
      })
      if (!response.ok) throw new Error(`Fuel stations answered with ${response.status}`)
      return ((await response.json()) as { stations: FuelStation[] }).stations
    },
  })

/** The lowest prices of a station for each hour of the last days that has any. */
export const fuelHistoryQuery = (stationId: string) =>
  queryOptions({
    queryKey: [FUEL_KEY, 'hourly-prices', stationId],
    queryFn: async () => {
      const { data } = await supabase
        .rpc('fuel_history', { p_station_id: stationId })
        .throwOnError()
      return data
    },
  })
