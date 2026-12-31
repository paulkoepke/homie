import { type CountdownEntry, formatCount, formatTarget } from '@/lib/countdown'

interface CountdownRowProps {
  entry: CountdownEntry
  now: Date
  /** Reached zero, there is nothing left to count. */
  over?: boolean
}

export function CountdownRow({ entry, now, over = false }: CountdownRowProps) {
  return (
    <span className="flex min-h-16 flex-wrap items-center justify-between gap-x-3 px-4 py-2">
      <span className="min-w-0">
        <span className="block font-heading text-lg font-medium break-words">{entry.title}</span>
        <span className="block text-sm text-muted-foreground">
          {entry.countdown.counts_up && 'seit '}
          {formatTarget(entry)}
        </span>
      </span>
      {!over && (
        <span className="font-heading text-xl font-medium text-primary tabular-nums">
          {formatCount(entry, now)}
        </span>
      )}
    </span>
  )
}
