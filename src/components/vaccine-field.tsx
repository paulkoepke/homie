import { useState } from 'react'
import { TextField } from '@/components/form-dialog'
import { searchVaccines } from '@/lib/vaccine-products'

interface Product {
  name: string
  diseases: string[]
}

interface VaccineFieldProps {
  placeholder: string
  products: Product[]
  diseaseName: (disease: string) => string
  value: string
  onChange: (name: string) => void
  onPick: (product: Product) => void
}

/** Suggests known vaccines while typing. Any other name can be entered as well. */
export function VaccineField({
  placeholder,
  products,
  diseaseName,
  value,
  onChange,
  onPick,
}: VaccineFieldProps) {
  const [isSearching, setIsSearching] = useState(false)
  const [isPicked, setIsPicked] = useState(false)
  const matches = isSearching ? searchVaccines(value, products).slice(0, 5) : []

  function pick(product: Product) {
    setIsSearching(false)
    setIsPicked(true)
    onPick(product)
  }

  return (
    <div className="grid gap-2">
      <TextField
        label="Impfstoff (optional)"
        placeholder={placeholder}
        hint={isPicked && 'Bitte die markierten Krankheiten mit dem Impfpass vergleichen.'}
        value={value}
        onChange={(name) => {
          setIsSearching(true)
          onChange(name)
        }}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || matches.length === 0) return
          // Enter must not submit the surrounding form.
          event.preventDefault()
          pick(matches[0])
        }}
      />
      {matches.length > 0 && (
        <ul aria-label="Vorschläge" className="divide-y rounded-lg border">
          {matches.map((product) => (
            <li key={product.name}>
              <button
                type="button"
                className="min-h-11 w-full px-3 py-2 text-left"
                onClick={() => pick(product)}
              >
                {product.name}
                <span className="block text-sm text-muted-foreground">
                  {product.diseases.map(diseaseName).join(', ')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
