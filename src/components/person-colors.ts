import type { PersonColor } from '@/lib/vacation'

/** All of them are light enough for the dark text color. */
export const colorClasses: Record<PersonColor, string> = {
  blue: 'bg-[#8db8e2]',
  orange: 'bg-[#f2a65e]',
  green: 'bg-[#93c47d]',
  pink: 'bg-[#eb9dbd]',
  purple: 'bg-[#b8a0e0]',
  teal: 'bg-[#6cc5bd]',
  yellow: 'bg-[#ebcb50]',
  red: 'bg-[#e5816f]',
}

export const colorLabels: Record<PersonColor, string> = {
  blue: 'Blau',
  orange: 'Orange',
  green: 'Grün',
  pink: 'Rosa',
  purple: 'Lila',
  teal: 'Türkis',
  yellow: 'Gelb',
  red: 'Rot',
}
