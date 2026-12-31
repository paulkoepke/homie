import { timingSafeEqual } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '../src/lib/database.types.js'
import type { FuelStation } from '../src/lib/fuel.js'

const {
  VITE_SUPABASE_URL,
  VITE_SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_SECRET_KEY,
  TANKERKOENIG_API_KEY,
  PUSH_SECRET,
} = process.env

/** In kilometers, the most that Tankerkönig allows. */
const RADIUS = '25'
/** More than are shown, because not all of them sell every kind of fuel. */
const MAX_STATIONS = 15

const auth = { persistSession: false, autoRefreshToken: false }

const fail = (status: number, error: string) => Response.json({ error }, { status })

const isPlace = (latitude: number, longitude: number) =>
  Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180

/** The stations around a place, nearest first, or the answer to send if there are none. */
async function findStations(latitude: number, longitude: number): Promise<FuelStation[] | Response> {
  try {
    const params = new URLSearchParams({
      lat: String(latitude),
      lng: String(longitude),
      rad: RADIUS,
      sort: 'dist',
      type: 'all',
      apikey: TANKERKOENIG_API_KEY ?? '',
    })
    const response = await fetch(`https://creativecommons.tankerkoenig.de/json/list.php?${params}`)
    const answer = (await response.json()) as {
      ok: boolean
      message?: string
      stations?: FuelStation[]
    }
    if (!answer.ok || !answer.stations) {
      console.error('Tankerkönig refused the request', response.status, answer.message)
      return fail(502, 'refused')
    }
    return answer.stations.slice(0, MAX_STATIONS)
  } catch (error) {
    console.error('Tankerkönig could not be reached', error)
    return fail(502, 'unreachable')
  }
}

/** Adds the prices to the history. With a home, the job in the database checks its place from now on. */
async function savePrices(
  latitude: number,
  longitude: number,
  stations: FuelStation[],
  homeId?: string,
): Promise<boolean> {
  if (!VITE_SUPABASE_URL || !SUPABASE_SECRET_KEY) return false
  const server = createClient<Database>(VITE_SUPABASE_URL, SUPABASE_SECRET_KEY, { auth })
  const { error } = await server.rpc('save_fuel_prices', {
    p_latitude: latitude,
    p_longitude: longitude,
    // Nobody can buy at the price of a closed station.
    p_prices: stations
      .filter(({ isOpen }) => isOpen)
      .map(({ id, e5, e10, diesel }) => ({
        id,
        e5: e5 || null,
        e10: e10 || null,
        diesel: diesel || null,
      })),
    p_home_id: homeId,
  })
  if (error) console.error('Fuel prices could not be saved', error)
  return !error
}

/** The stations around a place, nearest first. Keeps the key of Tankerkönig out of the browser. */
export async function GET(request: Request): Promise<Response> {
  const token = /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')?.[1]
  if (!token) return fail(401, 'unauthorized')
  if (!VITE_SUPABASE_URL || !VITE_SUPABASE_PUBLISHABLE_KEY || !TANKERKOENIG_API_KEY) {
    return fail(500, 'missing_keys')
  }
  // Only members of a household can see a home. Nobody else may use up the requests of the key.
  const caller = createClient<Database>(VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, {
    auth,
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
  const { data: homes } = await caller.from('homes').select('id').limit(1)
  if (!homes?.length) return fail(403, 'forbidden')

  const { searchParams } = new URL(request.url)
  const latitude = Number(searchParams.get('lat') || NaN)
  const longitude = Number(searchParams.get('lng') || NaN)
  if (!isPlace(latitude, longitude)) return fail(400, 'invalid_place')

  const stations = await findStations(latitude, longitude)
  if (stations instanceof Response) return stations
  // The current prices are still worth showing if this fails.
  await savePrices(latitude, longitude, stations, homes[0].id)
  return Response.json({ stations })
}

function isJob(request: Request): boolean {
  const given = Buffer.from(request.headers.get('authorization') ?? '')
  const expected = Buffer.from(`Bearer ${PUSH_SECRET}`)
  return Boolean(PUSH_SECRET) && given.length === expected.length && timingSafeEqual(given, expected)
}

/** Only stores the prices around a place. Called by private.check_fuel_prices() in the database. */
export async function POST(request: Request): Promise<Response> {
  if (!isJob(request)) return fail(401, 'unauthorized')
  if (!TANKERKOENIG_API_KEY) return fail(500, 'missing_keys')
  const { latitude, longitude } = (await request.json()) as { latitude: number; longitude: number }
  if (!isPlace(latitude, longitude)) return fail(400, 'invalid_place')

  const stations = await findStations(latitude, longitude)
  if (stations instanceof Response) return stations
  if (!(await savePrices(latitude, longitude, stations))) return fail(500, 'not_saved')
  return Response.json({ stations: stations.length })
}
