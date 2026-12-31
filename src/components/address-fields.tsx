import { TextField } from '@/components/form-dialog'
import type { Address } from '@/lib/address'

interface AddressFieldsProps {
  value: Address
  onChange: (address: Address) => void
}

export function AddressFields({ value, onChange }: AddressFieldsProps) {
  /** Connects a field of the form with its value. */
  const field = (key: keyof Address) => ({
    value: value[key],
    onChange: (text: string) => onChange({ ...value, [key]: text }),
  })

  return (
    <>
      <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
        <TextField label="Straße" autoCapitalize="words" {...field('street')} />
        <TextField label="Hausnr." {...field('house_number')} />
      </div>
      <div className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3">
        <TextField label="PLZ" inputMode="numeric" {...field('postal_code')} />
        <TextField label="Stadt" autoCapitalize="words" {...field('city')} />
      </div>
    </>
  )
}
