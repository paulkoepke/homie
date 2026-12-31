/**
 * Reads "1.234,56 €". A point before three digits separates thousands, before
 * fewer it is a decimal point. Returns null for empty input and undefined for
 * anything invalid.
 */
export function parseEuros(input: string): number | null | undefined {
  const text = input.replace(/\s|€/g, '')
  if (text === '') return null
  if (/^\d{1,3}\.\d{3}(,\d{1,2})?$/.test(text)) {
    return Number(text.replace('.', '').replace(',', '.'))
  }
  return /^\d{1,6}([.,]\d{1,2})?$/.test(text) ? Number(text.replace(',', '.')) : undefined
}

export const formatEuros = (euros: number) =>
  euros.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' })
