import { useQuery } from '@tanstack/react-query'
import { Archive, Carrot, Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { PageHeader } from '@/components/page-header'
import { QueryStatus } from '@/components/query-status'
import { RecipeImage } from '@/components/recipe-image'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { type Recipe, recipesQuery } from '@/lib/catalog'
import { searchByName } from '@/lib/search'

/** How many more recipes show each time the end of a list comes close. */
const PAGE = 20
/** Kept while the app is open, so that going back returns to the same place. */
let lastSearch = ''
const lastShown = { active: PAGE, archived: PAGE }

export function RecipesPage() {
  const recipes = useQuery(recipesQuery)
  const [search, setSearch] = useState(lastSearch)
  const matches = searchByName(recipes.data ?? [], search)
  const active = matches.filter((recipe) => !recipe.archived_at)
  const archived = matches.filter((recipe) => recipe.archived_at)

  return (
    <>
      <PageHeader title="Rezepte" />
      <div className="mb-4 flex gap-2">
        <Button asChild className="h-11 flex-1">
          <Link to="/recipes/new">
            <Plus aria-hidden />
            Neues Rezept
          </Link>
        </Button>
        <Button asChild variant="outline" className="h-11 flex-1">
          <Link to="/ingredients">
            <Carrot aria-hidden />
            Zutaten
          </Link>
        </Button>
      </div>
      {!recipes.data ? (
        <QueryStatus queries={[recipes]} />
      ) : recipes.data.length === 0 ? (
        <p className="text-muted-foreground">Noch keine Rezepte vorhanden.</p>
      ) : (
        <>
          <Input
            type="search"
            aria-label="Rezepte suchen"
            placeholder="Suchen"
            value={search}
            onChange={(event) => {
              lastSearch = event.target.value
              lastShown.active = lastShown.archived = PAGE
              setSearch(lastSearch)
            }}
          />
          <RecipeList key={search} list="active" recipes={active} />
          {archived.length > 0 && (
            <details className="mt-4 border-t">
              <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-muted-foreground">
                <Archive aria-hidden className="size-4" />
                Archiv ({archived.length})
              </summary>
              <RecipeList key={search} list="archived" recipes={archived} />
            </details>
          )}
          {matches.length === 0 && <p className="text-muted-foreground">Nichts gefunden.</p>}
        </>
      )}
    </>
  )
}

/** All recipes are loaded already, but rows and their pictures only appear while scrolling. */
function RecipeList({ list, recipes }: { list: keyof typeof lastShown; recipes: Recipe[] }) {
  const [shown, setShown] = useState(lastShown[list])
  const marker = useRef<HTMLLIElement>(null)
  const hasMore = shown < recipes.length

  useEffect(() => {
    if (!hasMore || !marker.current) return
    // Observed anew after every step, in case the end is still close.
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        lastShown[list] = shown + PAGE
        setShown(shown + PAGE)
      },
      { rootMargin: '0px 0px 600px' },
    )
    observer.observe(marker.current)
    return () => observer.disconnect()
  }, [hasMore, list, shown])

  return (
    <ul className="mt-2 divide-y">
      {recipes.slice(0, shown).map((recipe) => (
        <li key={recipe.id}>
          <Link to={`/recipes/${recipe.id}`} className="flex items-center gap-3 py-2">
            <RecipeImage path={recipe.image_path} className="h-14 w-20 rounded-lg" />
            <span className="min-w-0 flex-1">
              <span className="font-heading text-lg font-medium">{recipe.name}</span>
              {recipe.description && (
                <span className="block truncate text-sm text-muted-foreground">
                  {recipe.description}
                </span>
              )}
            </span>
          </Link>
        </li>
      ))}
      {hasMore && <li ref={marker} aria-hidden className="h-px" />}
    </ul>
  )
}
