// Trade names as they appear in vaccination cards, including ones that are no longer sold.
// Updated by hand, see docs/maintenance.md.

import type { Disease } from '@/lib/vaccines'

export interface VaccineProduct {
  name: string
  diseases: Disease[]
}

const TD: Disease[] = ['tetanus', 'diphtheria']
const TDAP: Disease[] = [...TD, 'pertussis']
const TDAP_IPV: Disease[] = [...TDAP, 'polio']
const FIVE: Disease[] = [...TDAP_IPV, 'hib']
const SIX: Disease[] = [...FIVE, 'hepatitis-b']
const MMR: Disease[] = ['measles', 'mumps', 'rubella']
const MMRV: Disease[] = [...MMR, 'varicella']

/** Shorter names come before longer ones that start the same, so that they are suggested first. */
const groups: [Disease[], string[]][] = [
  [TD, ['Td-pur', 'Td-Immun']],
  [TDAP, ['Boostrix', 'Covaxis', 'TdaP-Immun', 'Infanrix']],
  [[...TD, 'polio'], ['Revaxis']],
  [TDAP_IPV, ['Boostrix Polio', 'Repevax']],
  [FIVE, ['Infanrix-IPV+Hib', 'Pentavac', 'Pentaxim']],
  [[...TDAP_IPV, 'hepatitis-b'], ['Infanrix Penta']],
  [SIX, ['Infanrix hexa', 'Hexacima', 'Hexyon', 'Vaxelis', 'Hexavac']],
  [['polio'], ['Imovax Polio', 'IPV Mérieux']],
  [MMR, ['Priorix', 'M-M-RVAXPRO']],
  [MMRV, ['Priorix-Tetra', 'ProQuad']],
  [['varicella'], ['Varilrix', 'Varivax']],
  [
    ['influenza'],
    ['Efluelda', 'Fluad', 'Flucelvax', 'Fluenz', 'Influsplit', 'Influvac', 'Supemtek', 'Vaxigrip', 'Xanaflu'],
  ],
  [
    ['covid'],
    [
      'Comirnaty',
      'Spikevax',
      'Vaxzevria',
      'COVID-19 Vaccine AstraZeneca',
      'Jcovden',
      'COVID-19 Vaccine Janssen',
      'Nuvaxovid',
      'Bimervax',
      'Kostaive',
      'mNEXSPIKE',
      'VidPrevtyn Beta',
    ],
  ],
  [['influenza', 'covid'], ['mCombriax']],
  [['tbe'], ['FSME-Immun', 'Encepur']],
  [['hepatitis-a'], ['Havrix', 'Avaxim', 'VAQTA']],
  [['hepatitis-b'], ['Engerix-B', 'HBVAXPRO', 'Gen H-B-Vax', 'Fendrix', 'Heplisav B']],
  [['hepatitis-a', 'hepatitis-b'], ['Twinrix', 'Ambirix']],
  [['hepatitis-a', 'typhoid'], ['ViATIM', 'Hepatyrix']],
  [['hpv'], ['Gardasil', 'Gardasil 9', 'Cervarix']],
  [['meningococcal-acwy'], ['MenQuadfi', 'Menveo', 'Nimenrix', 'Mencevax ACWY']],
  [['meningococcal-b'], ['Bexsero', 'Trumenba']],
  [['meningococcal-c'], ['Menjugate', 'NeisVac-C', 'Meningitec']],
  [['hib'], ['Hiberix']],
  [
    ['pneumococcal'],
    [
      'Prevenar',
      'Prevenar 13',
      'Prevenar 20',
      'Apexxnar',
      'Pneumovax 23',
      'Synflorix',
      'Vaxneuvance',
      'Capvaxive',
    ],
  ],
  [['zoster'], ['Shingrix', 'Zostavax']],
  [['rsv'], ['Abrysvo', 'Arexvy', 'mRESVIA']],
  [['rabies'], ['Rabipur', 'Verorab', 'Rabivac']],
  [['typhoid'], ['Typhim Vi', 'Typhoral L', 'Typherix']],
  [['yellow-fever'], ['Stamaril']],
  [['japanese-encephalitis'], ['Ixiaro']],
  // Cholera, dengue and chikungunya
  [['other'], ['Dukoral', 'Vaxchora', 'Qdenga', 'Ixchiq', 'Vimkunya']],
]

export const vaccineProducts: VaccineProduct[] = groups.flatMap(([diseases, names]) =>
  names.map((name) => ({ name, diseases })),
)

/** Cards, stickers and people disagree on spaces, hyphens and capitals. */
const simplify = (text: string) =>
  text
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')

/** Names containing the text, the ones starting with it first. */
export function searchVaccines<T extends { name: string }>(text: string, products: T[]): T[] {
  const search = simplify(text)
  if (!search) return []
  const position = ({ name }: T) => simplify(name).indexOf(search)
  return products
    .filter((product) => position(product) >= 0)
    .sort((a, b) => Number(position(a) > 0) - Number(position(b) > 0))
}
