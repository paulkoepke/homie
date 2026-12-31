import { Plus, X } from 'lucide-react'
import { SortableList } from '@/components/sortable-list'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import type { RecipeStep } from '@/lib/catalog'

/** The id only exists while editing, to keep the inputs apart. */
export interface StepRow extends RecipeStep {
  id: string
}

interface RecipeStepsFieldProps {
  steps: StepRow[]
  onChange: (steps: StepRow[]) => void
}

/** Edits, adds, removes and reorders the cooking steps. */
export function RecipeStepsField({ steps, onChange }: RecipeStepsFieldProps) {
  const update = (id: string, change: Partial<RecipeStep>) =>
    onChange(steps.map((step) => (step.id === id ? { ...step, ...change } : step)))

  return (
    <section aria-labelledby="steps-heading" className="grid gap-2">
      <h2 id="steps-heading" className="text-sm font-medium">
        Zubereitung
      </h2>
      <SortableList
        onReorder={(ids) =>
          onChange(ids.flatMap((id) => steps.find((step) => step.id === id) ?? []))
        }
        items={steps.map((step, index) => ({
          id: step.id,
          name: `Schritt ${index + 1}`,
          content: (
            <div className="grid min-w-0 flex-1 gap-2 py-3">
              <div className="flex items-center gap-2">
                <Input
                  aria-label={`Überschrift von Schritt ${index + 1}`}
                  placeholder={`Schritt ${index + 1}`}
                  autoComplete="off"
                  value={step.title}
                  onChange={(event) => update(step.id, { title: event.target.value })}
                />
                <Button
                  type="button"
                  variant="ghost"
                  aria-label={`Schritt ${index + 1} entfernen`}
                  className="h-11 w-9 text-muted-foreground"
                  onClick={() => onChange(steps.filter(({ id }) => id !== step.id))}
                >
                  <X aria-hidden />
                </Button>
              </div>
              <Textarea
                aria-label={`Text von Schritt ${index + 1}`}
                value={step.text}
                onChange={(event) => update(step.id, { text: event.target.value })}
              />
            </div>
          ),
        }))}
      />
      <Button
        type="button"
        variant="outline"
        className="h-11"
        onClick={() => onChange([...steps, { id: crypto.randomUUID(), title: '', text: '' }])}
      >
        <Plus aria-hidden />
        Schritt hinzufügen
      </Button>
    </section>
  )
}
