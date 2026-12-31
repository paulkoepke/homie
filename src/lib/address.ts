import type { Row } from '@/lib/row'

/** The parts of an address, the same for the home and contacts. Unknown ones are empty. */
export type Address = Pick<Row<'homes'>, 'street' | 'house_number' | 'postal_code' | 'city'>

/** Also takes them out of a row with more columns. */
export const trimAddress = ({ street, house_number, postal_code, city }: Address): Address => ({
  street: street.trim(),
  house_number: house_number.trim(),
  postal_code: postal_code.trim(),
  city: city.trim(),
})

/** As on a letter, in up to two lines. Empty without any part. */
export const formatAddress = ({ street, house_number, postal_code, city }: Address) =>
  [`${street} ${house_number}`, `${postal_code} ${city}`]
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n')

/** Opens Apple Maps on Apple devices and Google Maps everywhere else. */
export function mapsUrl(address: Address, userAgent = navigator.userAgent): string {
  const query = encodeURIComponent(formatAddress(address).replace('\n', ', '))
  return /iPhone|iPad|Macintosh/.test(userAgent)
    ? `https://maps.apple.com/?q=${query}`
    : `https://www.google.com/maps/search/?api=1&query=${query}`
}
