// What dogs, cats and rabbits are vaccinated against. There are no recommendations, only what the vet entered counts.

import { latestFirst } from '@/lib/dates'
import type { Row } from '@/lib/row'

export type PetVaccination = Row<'pet_vaccinations'>

type Species = 'dog' | 'cat' | 'rabbit'

/** The keys are stored in the database, so they must not change. */
const diseaseLabels = {
  rabies: 'Tollwut',
  distemper: 'Staupe',
  hepatitis: 'Hepatitis (HCC)',
  parvovirus: 'Parvovirose',
  parainfluenza: 'Parainfluenza',
  leptospirosis: 'Leptospirose',
  bordetella: 'Bordetella (Zwingerhusten)',
  lyme: 'Borreliose',
  leishmaniasis: 'Leishmaniose',
  panleukopenia: 'Katzenseuche',
  'cat-flu': 'Katzenschnupfen',
  leukemia: 'Leukose (FeLV)',
  myxomatosis: 'Myxomatose',
  rhd: 'RHD',
  other: 'Sonstige',
}

export type PetDisease = keyof typeof diseaseLabels

const speciesDiseases: Record<Species, PetDisease[]> = {
  dog: [
    'rabies',
    'distemper',
    'hepatitis',
    'parvovirus',
    'parainfluenza',
    'leptospirosis',
    'bordetella',
    'lyme',
    'leishmaniasis',
    'other',
  ],
  cat: ['rabies', 'panleukopenia', 'cat-flu', 'leukemia', 'bordetella', 'other'],
  rabbit: ['myxomatosis', 'rhd', 'other'],
}

/** What a species can be vaccinated against, everything while it is unknown. */
export const petDiseases = (species: Species | null): PetDisease[] =>
  species ? speciesDiseases[species] : (Object.keys(diseaseLabels) as PetDisease[])

export const petDiseaseName = (disease: string) =>
  diseaseLabels[disease as PetDisease] ?? disease

const SHP: PetDisease[] = ['distemper', 'hepatitis', 'parvovirus']
const SHPPI: PetDisease[] = [...SHP, 'parainfluenza']
const RCP: PetDisease[] = ['cat-flu', 'panleukopenia']

/** Trade names as they are on the stickers, see docs/maintenance.md. */
const products: Record<Species, [PetDisease[], string[]][]> = {
  dog: [
    [['rabies'], ['Nobivac T', 'Versiguard Rabies', 'Rabisin']],
    [SHP, ['Nobivac SHP', 'Eurican DAP']],
    [SHPPI, ['Nobivac SHPPi', 'Versican Plus DHPPi', 'Eurican DAPPi']],
    [['parainfluenza'], ['Nobivac Pi', 'Versican Plus Pi']],
    [['leptospirosis'], ['Nobivac L4', 'Versican Plus L4', 'Eurican L4']],
    [['parainfluenza', 'leptospirosis'], ['Versican Plus Pi/L4']],
    [['parainfluenza', 'leptospirosis', 'rabies'], ['Versican Plus Pi/L4R']],
    [[...SHPPI, 'leptospirosis'], ['Versican Plus DHPPi/L4']],
    [[...SHPPI, 'leptospirosis', 'rabies'], ['Versican Plus DHPPi/L4R']],
    [['bordetella', 'parainfluenza'], ['Nobivac BbPi', 'Nobivac KC']],
    [['leishmaniasis'], ['Letifend']],
  ],
  cat: [
    [['rabies'], ['Nobivac T', 'Versiguard Rabies', 'Rabisin', 'Purevax Rabies']],
    [RCP, ['Purevax RCP', 'Nobivac Tricat Trio']],
    [[...RCP, 'leukemia'], ['Purevax RCP FeLV']],
    [['leukemia'], ['Purevax FeLV', 'Leucogen']],
  ],
  rabbit: [
    [['myxomatosis', 'rhd'], ['Nobivac Myxo-RHD', 'Nobivac Myxo-RHD Plus']],
    [['rhd'], ['Eravac', 'Filavac']],
  ],
}

/** The vaccines suggested for a species. */
export const petVaccineProducts = (species: Species | null) =>
  species
    ? products[species].flatMap(([diseases, names]) => names.map((name) => ({ name, diseases })))
    : []

export interface PetVaccineStatus {
  disease: string
  /** The latest shot, earlier ones no longer count. */
  last: PetVaccination
  /** The last day it is valid, null if the vet entered none. */
  validUntil: string | null
  isExpired: boolean
}

/** One status for every disease with an entry, the most urgent first. */
export function petVaccineStatuses(shots: PetVaccination[], today: string): PetVaccineStatus[] {
  const sorted = latestFirst(shots)
  return [...new Set(sorted.flatMap(({ diseases }) => diseases))]
    .flatMap((disease): PetVaccineStatus[] => {
      const last = sorted.find(({ diseases }) => diseases.includes(disease))
      if (!last) return []
      const validUntil = last.valid_until
      return [{ disease, last, validUntil, isExpired: validUntil !== null && validUntil < today }]
    })
    .sort(
      (a, b) =>
        (a.validUntil ?? '9999').localeCompare(b.validUntil ?? '9999') ||
        petDiseaseName(a.disease).localeCompare(petDiseaseName(b.disease), 'de'),
    )
}

/** The shots of each day, the latest day first. */
export function shotsByDay(shots: PetVaccination[]): { date: string; shots: PetVaccination[] }[] {
  const sorted = latestFirst(shots)
  return [...new Set(sorted.map(({ date }) => date))].map((date) => ({
    date,
    shots: sorted.filter((shot) => shot.date === date),
  }))
}
