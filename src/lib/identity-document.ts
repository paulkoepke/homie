import { Constants } from '@/lib/database.types'
import { addInterval, formatLongDate, formatUntil } from '@/lib/dates'
import type { Row } from '@/lib/row'
import type { Vacation } from '@/lib/vacation'

/** A passport or the like. Only when it expires, no number. */
export type IdentityDocument = Row<'identity_documents'>
export type IdentityDocumentKind = IdentityDocument['kind']

export const documentKinds = Constants.public.Enums.identity_document_kind

/** The notifications use the same names, see private.send_document_reminders(). */
export const documentKindLabels: Record<IdentityDocumentKind, string> = {
  id_card: 'Personalausweis',
  passport: 'Reisepass',
  driving_license: 'Führerschein',
  other: 'Sonstiges',
}

export const documentTitle = ({ kind, name }: Pick<IdentityDocument, 'kind' | 'name'>) =>
  kind === 'other' ? name : documentKindLabels[kind]

/** A change to the documents that can be stored and sent later. */
export type IdentityDocumentChange =
  | { type: 'save'; document: IdentityDocument }
  | { type: 'delete'; id: string }

/** Applying a change twice gives the same result as applying it once. */
export function applyIdentityDocumentChange(
  documents: IdentityDocument[],
  change: IdentityDocumentChange,
): IdentityDocument[] {
  if (change.type === 'delete') return documents.filter(({ id }) => id !== change.id)
  const { document } = change
  return documents.some(({ id }) => id === document.id)
    ? documents.map((known) => (known.id === document.id ? document : known))
    : [...documents, document]
}

export type DocumentStatus = 'expired' | 'soon' | 'valid'

/** Soon starts with the first reminder, three months before. The last day still counts as valid. */
export function documentStatus(expiryDate: string, today: string): DocumentStatus {
  if (expiryDate < today) return 'expired'
  return addInterval(expiryDate, -3, 'month') <= today ? 'soon' : 'valid'
}

export function describeExpiry(expiryDate: string, today: string): string {
  if (expiryDate < today) return `Abgelaufen am ${formatLongDate(expiryDate)}`
  if (expiryDate === today) return 'Läuft heute ab'
  return `Gültig bis ${formatLongDate(expiryDate)}, läuft ${formatUntil(expiryDate, today)} ab`
}

/**
 * What to renew before a vacation: identity cards and passports that expire before its end, and
 * passports that are not valid for another six months, which some countries ask for.
 */
export function travelWarnings(
  documents: IdentityDocument[],
  { person_id, end_date }: Pick<Vacation, 'person_id' | 'end_date'>,
  today: string,
): string[] {
  if (end_date < today) return []
  return (['id_card', 'passport'] as const).flatMap((kind) => {
    // An old one may still be there next to the new one.
    const expiry = documents
      .filter((document) => document.person_id === person_id && document.kind === kind)
      .map(({ expiry_date }) => expiry_date)
      .toSorted()
      .at(-1)
    if (!expiry) return []
    const label = documentKindLabels[kind]
    const date = formatLongDate(expiry)
    if (expiry < today) return [`${label} ist am ${date} abgelaufen.`]
    if (expiry < end_date) return [`${label} läuft am ${date} ab, vor dem Ende des Urlaubs.`]
    if (kind === 'passport' && expiry < addInterval(end_date, 6, 'month')) {
      return [
        `${label} ist nur bis ${date} gültig. Manche Länder verlangen nach der Reise noch 6 Monate.`,
      ]
    }
    return []
  })
}
