import { expect, it } from 'vitest'
import {
  applyIdentityDocumentChange,
  describeExpiry,
  documentStatus,
  documentTitle,
  type IdentityDocument,
  travelWarnings,
} from '@/lib/identity-document'

const passport: IdentityDocument = {
  id: 'passport',
  kind: 'passport',
  name: '',
  expiry_date: '2027-08-31',
  person_id: null,
  created_at: '2027-01-02T12:00:00Z',
}

it('expires after the last day', () => {
  expect(documentStatus('2027-08-31', '2027-05-30')).toBe('valid')
  expect(documentStatus('2027-08-31', '2027-05-31')).toBe('soon')
  expect(documentStatus('2027-08-31', '2027-08-31')).toBe('soon')
  expect(documentStatus('2027-08-31', '2027-09-01')).toBe('expired')
})

it('describes when it expires', () => {
  expect(describeExpiry('2027-08-31', '2027-01-02')).toBe(
    'Gültig bis 31. August 2027, läuft in 7 Monaten ab',
  )
  expect(describeExpiry('2027-08-31', '2027-08-31')).toBe('Läuft heute ab')
  expect(describeExpiry('2027-08-31', '2027-09-01')).toBe('Abgelaufen am 31. August 2027')
})

it('only uses the name for other documents', () => {
  expect(documentTitle(passport)).toBe('Reisepass')
  expect(documentTitle({ kind: 'other', name: 'Visum' })).toBe('Visum')
})

it('applies changes, also twice', () => {
  const renewed = { ...passport, expiry_date: '2037-08-31' }
  const added = applyIdentityDocumentChange([], { type: 'save', document: passport })
  expect(added).toEqual([passport])
  const change = { type: 'save', document: renewed } as const
  expect(applyIdentityDocumentChange(applyIdentityDocumentChange(added, change), change)).toEqual([
    renewed,
  ])
  expect(applyIdentityDocumentChange(added, { type: 'delete', id: 'passport' })).toEqual([])
})

it('warns before a vacation', () => {
  const mine = { ...passport, person_id: 'max' }
  const warnings = (end_date: string, documents: IdentityDocument[] = [mine], today = '2027-01-02') =>
    travelWarnings(documents, { person_id: 'max', end_date }, today)
  expect(warnings('2027-02-28')).toEqual([])
  expect(warnings('2027-03-01')).toEqual([
    'Reisepass ist nur bis 31. August 2027 gültig. Manche Länder verlangen nach der Reise noch 6 Monate.',
  ])
  expect(warnings('2027-08-31')[0]).toContain('6 Monate')
  expect(warnings('2027-09-01')).toEqual([
    'Reisepass läuft am 31. August 2027 ab, vor dem Ende des Urlaubs.',
  ])
  expect(warnings('2027-12-01', [mine], '2027-10-01')).toEqual([
    'Reisepass ist am 31. August 2027 abgelaufen.',
  ])
  // Past vacations, the six months for identity cards, others, licenses and renewed ones.
  expect(warnings('2027-09-01', [mine], '2027-10-01')).toEqual([])
  expect(warnings('2027-08-01', [{ ...mine, kind: 'id_card' }])).toEqual([])
  expect(warnings('2027-09-01', [passport, { ...mine, kind: 'driving_license' }])).toEqual([])
  expect(warnings('2027-09-01', [{ ...mine, id: 'new', expiry_date: '2037-08-31' }, mine])).toEqual([])
})
