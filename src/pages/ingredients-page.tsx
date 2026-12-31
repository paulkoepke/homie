import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { PageHeader } from '@/components/page-header'
import { QueryStatus } from '@/components/query-status'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { categoriesQuery, ingredientsQuery, kindLabels } from '@/lib/catalog'
import { searchByName } from '@/lib/search'
import { unitLabels } from '@/lib/units'

export function IngredientsPage() {
  const ingredients = useQuery(ingredientsQuery)
  const categories = useQuery(categoriesQuery)
  const [search, setSearch] = useState('')
  const matches = searchByName(ingredients.data ?? [], search)
  // Supermarket first, the order of the enum in the database.
  const sections = (categories.data ?? [])
    .map((category) => ({
      category,
      items: matches.filter((ingredient) => ingredient.category_id === category.id),
    }))
    .filter((section) => section.items.length > 0)

  return (
    <>
      <PageHeader
        title="Zutaten"
        backTo="/recipes"
        action={
          <Button asChild variant="ghost" className="-mr-2 size-11">
            <Link to="/ingredients/new" aria-label="Neue Zutat">
              <Plus aria-hidden className="size-6" />
            </Link>
          </Button>
        }
      />
      {!ingredients.data || !categories.data ? (
        <QueryStatus queries={[ingredients, categories]} />
      ) : (
        <>
          <Input
            type="search"
            aria-label="Zutaten suchen"
            placeholder="Suchen"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          {sections.map(({ category, items }) => (
            <section key={category.id} className="mt-5">
              <h2 className="text-sm font-semibold text-muted-foreground">
                {category.list !== 'supermarket' && `${kindLabels[category.list]}: `}
                {category.name}
              </h2>
              <ul className="divide-y">
                {items.map((ingredient) => (
                  <li key={ingredient.id}>
                    <Link
                      to={`/ingredients/${ingredient.id}`}
                      className="flex min-h-11 items-center justify-between gap-3"
                    >
                      {ingredient.name}
                      <span className="shrink-0 text-sm text-muted-foreground">
                        {[
                          ingredient.is_pantry && 'Vorrat',
                          ingredient.default_unit && unitLabels[ingredient.default_unit],
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {sections.length === 0 && (
            <p className="mt-4 text-muted-foreground">Nichts gefunden.</p>
          )}
        </>
      )}
    </>
  )
}
