import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { PageHeader } from '@/components/page-header'
import { Input } from '@/components/ui/input'
import { useNavItems } from '@/hooks/use-nav-items'
import { searchByName } from '@/lib/search'

/** Lists the pages without quick access. The search also finds those in the navigation. */
export function MorePage() {
  const { bar, more } = useNavItems()
  const [search, setSearch] = useState('')
  const found = search.trim()
    ? searchByName(
        [...bar, ...more].map((item) => ({ ...item, name: item.label })),
        search,
      )
    : more

  return (
    <>
      <PageHeader title="Mehr" />
      <Input
        type="search"
        aria-label="Seiten suchen"
        placeholder="Suchen"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {found.length > 0 ? (
        <ul className="mt-4 divide-y rounded-xl border bg-card">
          {found.map(({ id, to, label, icon: Icon }) => (
            <li key={id}>
              <Link to={to} className="flex min-h-14 items-center gap-3 px-4 py-2">
                <Icon aria-hidden className="size-5 text-primary" />
                <span className="min-w-0 flex-1 break-words">{label}</span>
                <ChevronRight aria-hidden className="size-5 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-muted-foreground">Nichts gefunden.</p>
      )}
    </>
  )
}
