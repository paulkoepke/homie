import { Button } from '@/components/ui/button'
import { useOnline } from '@/hooks/use-online'

interface QueryStatusProps {
  queries: { isError: boolean; refetch: () => unknown }[]
}

/** Placeholder while the given queries have no data yet. */
export function QueryStatus({ queries }: QueryStatusProps) {
  const online = useOnline()
  const failed = queries.filter((query) => query.isError)
  if (!online) {
    return <p className="text-muted-foreground">Das ist offline noch nicht verfügbar.</p>
  }
  if (failed.length === 0) return <p className="text-muted-foreground">Lädt …</p>
  return (
    <div role="alert" className="grid justify-items-start gap-3">
      <p>Die Daten konnten nicht geladen werden.</p>
      <Button
        variant="outline"
        className="h-11"
        onClick={() => failed.forEach((query) => query.refetch())}
      >
        Erneut versuchen
      </Button>
    </div>
  )
}
