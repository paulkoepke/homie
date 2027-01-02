import { describe, expect, it } from 'vitest'
import { maskDate, maskTime, parseDateInput, parseTimeInput } from './typed-input'

/** What the field shows after typing one key at a time. */
const type = (mask: (text: string) => string, keys: string) =>
  [...keys].reduce((text, key) => mask(text + key), '')

describe('maskDate', () => {
  it('puts in the dots while digits are typed', () => {
    expect(type(maskDate, '02012027')).toBe('02.01.2027')
    expect(type(maskDate, '020')).toBe('02.0')
    expect(type(maskDate, '02')).toBe('02')
  })

  it('keeps typed dots and short parts', () => {
    expect(type(maskDate, '2.1.27')).toBe('2.1.27')
    expect(type(maskDate, '02..01')).toBe('02.01')
  })

  it('takes a date typed with dots or commas', () => {
    expect(type(maskDate, '16.10.1996')).toBe('16.10.1996')
    expect(type(maskDate, '16,10,1996')).toBe('16.10.1996')
    expect(type(maskTime, '18,30')).toBe('18:30')
  })

  it('stops after four digits of the year and takes a pasted date', () => {
    expect(type(maskDate, '020120279')).toBe('02.01.2027')
    expect(maskDate('2027-01-02')).toBe('02.01.2027')
  })
})

describe('parseDateInput', () => {
  it('reads a complete date', () => {
    expect(parseDateInput('02.01.2027', 2057)).toBe('2027-01-02')
    expect(parseDateInput('2.1.2027', 2057)).toBe('2027-01-02')
  })

  it('puts a short year in the right century', () => {
    expect(parseDateInput('02.01.27', 2057)).toBe('2027-01-02')
    expect(parseDateInput('24.12.85', 2027)).toBe('1985-12-24')
    expect(parseDateInput('24.12.27', 2027)).toBe('2027-12-24')
    expect(parseDateInput('24.12.28', 2027)).toBe('1928-12-24')
  })

  it('refuses what is incomplete or does not exist', () => {
    for (const text of ['', '02.01', '02.01.2', '02.01.202', '31.02.2027', '01.13.2027', '01.01.0027'])
      expect(parseDateInput(text, 2057)).toBeNull()
  })
})

describe('times', () => {
  it('puts in the colon', () => {
    expect(type(maskTime, '1830')).toBe('18:30')
    expect(type(maskTime, '830')).toBe('8:30')
    expect(type(maskTime, '0005')).toBe('00:05')
    expect(type(maskTime, '18305')).toBe('18:30')
  })

  it('reads only complete times of day', () => {
    expect(parseTimeInput('8:30')).toBe('08:30')
    expect(parseTimeInput('23:59')).toBe('23:59')
    for (const text of ['', '18', '18:3', '24:00', '12:60']) expect(parseTimeInput(text)).toBeNull()
  })
})
