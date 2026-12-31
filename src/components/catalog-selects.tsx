import type { ComponentProps } from 'react'
import {
  NativeSelect,
  NativeSelectOptGroup,
  NativeSelectOption,
} from '@/components/ui/native-select'
import { type Category, hasSections, kindLabels, type ListKind, listKinds } from '@/lib/catalog'
import { type Unit, unitLabels, units } from '@/lib/units'

type SelectProps<T> = Omit<ComponentProps<typeof NativeSelect>, 'value' | 'onChange'> & {
  value: T
  onChange: (value: T) => void
}

export function UnitSelect({ value, onChange, ...props }: SelectProps<Unit | null>) {
  return (
    <NativeSelect
      {...props}
      value={value ?? ''}
      onChange={(event) => onChange((event.target.value || null) as Unit | null)}
    >
      <NativeSelectOption value="">–</NativeSelectOption>
      {units.map((unit) => (
        <NativeSelectOption key={unit} value={unit}>
          {unitLabels[unit]}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  )
}

interface CategorySelectProps extends SelectProps<string> {
  categories: Category[]
  kinds?: readonly ListKind[]
}

export function CategorySelect({
  categories,
  kinds = listKinds.filter(hasSections),
  value,
  onChange,
  ...props
}: CategorySelectProps) {
  return (
    <NativeSelect
      {...props}
      required
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      <NativeSelectOption value="" disabled>
        Abteilung wählen
      </NativeSelectOption>
      {kinds.map((kind) => (
        <NativeSelectOptGroup key={kind} label={kindLabels[kind]}>
          {categories
            .filter((category) => category.list === kind)
            .map((category) => (
              <NativeSelectOption key={category.id} value={category.id}>
                {category.name}
              </NativeSelectOption>
            ))}
        </NativeSelectOptGroup>
      ))}
    </NativeSelect>
  )
}
