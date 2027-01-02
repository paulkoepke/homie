import { expect, it } from 'vitest'
import { searchVaccines, vaccineProducts } from './vaccine-products'

const names = (text: string) => searchVaccines(text, vaccineProducts).map(({ name }) => name)

it('finds a name however it is written in the card', () => {
  expect(searchVaccines('COMIRNATY', vaccineProducts)).toEqual([{ name: 'Comirnaty', diseases: ['covid'] }])
  expect(names('fsme immun')).toEqual(['FSME-Immun'])
  expect(names('MMRVaxPro')).toEqual(['M-M-RVAXPRO'])
  expect(names('ipv merieux')).toEqual(['IPV Mérieux'])
})

it('suggests the plain name before its variants, and names starting with the text first', () => {
  expect(names('boostrix')).toEqual(['Boostrix', 'Boostrix Polio'])
  expect(names('prevenar')[0]).toBe('Prevenar')
  expect(names('polio')).toEqual(['Boostrix Polio', 'Imovax Polio'])
  expect(names('vax')[0]).toBe('Vaxelis')
})

it('suggests nothing without letters or for unknown names', () => {
  expect(names(' - ')).toEqual([])
  expect(names('Unbekannt')).toEqual([])
})

it('has every name once', () => {
  expect(new Set(vaccineProducts.map(({ name }) => name)).size).toBe(vaccineProducts.length)
})
