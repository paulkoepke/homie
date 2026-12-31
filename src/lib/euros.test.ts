import { expect, it } from 'vitest'
import { parseEuros } from './euros'

it('reads euros in German notation', () => {
  expect(['', '640', '640,5', '640.50 €', '1.234', '1.234,56'].map(parseEuros)).toEqual([
    null, 640, 640.5, 640.5, 1234, 1234.56,
  ])
  expect(['viel', '-5', '1,234', '1.23.4', '1.000.000'].map(parseEuros)).toEqual(Array(5).fill(undefined))
})
