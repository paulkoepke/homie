import { type KeyboardEvent, type PointerEvent, useState } from 'react'
import { addInterval, formatDate } from '@/lib/dates'
import { formatConsumption, type MonthConsumption, monthNote } from '@/lib/meter'
import { roundTicks } from '@/lib/step-chart'

const WIDTH = 320
const HEIGHT = 170
const PLOT = { left: 44, right: 312, top: 10, bottom: 144 }
const MONTHS = 12
const SLOT = (PLOT.right - PLOT.left) / MONTHS
const GAP = 2

const monthName = (month: string) => formatDate(month, { month: 'long', year: 'numeric' })

interface ConsumptionChartProps {
  label: string
  /** From old to new, at least one. */
  months: MonthConsumption[]
  unit: string
}

/** Bars for the last twelve months, next to those of the year before. */
export function ConsumptionChart({ label, months, unit }: ConsumptionChartProps) {
  const [selectedMonth, setSelectedMonth] = useState<string>()
  const latest = months[months.length - 1].month
  const byMonth = new Map(months.map((entry) => [entry.month, entry]))
  const slots = Array.from({ length: MONTHS }, (_, index) => {
    const month = addInterval(latest, index - MONTHS + 1, 'month')
    return {
      month,
      current: byMonth.get(month),
      before: byMonth.get(addInterval(month, -1, 'year')),
    }
  })
  // A month that has just begun says little.
  const selected =
    slots.find(({ month }) => month === selectedMonth) ??
    slots.findLast(({ current }) => current?.complete) ??
    slots[MONTHS - 1]
  const hasBefore = slots.some(({ before }) => before)
  const ticks = roundTicks([
    0,
    ...slots.flatMap(({ current, before }) => [current?.amount ?? 0, before?.amount ?? 0]),
  ])
  const highest = ticks[ticks.length - 1]
  const barWidth = hasBefore ? 8 : 14

  const y = (amount: number) =>
    PLOT.bottom - (amount / highest) * (PLOT.bottom - PLOT.top)

  /** Rounded at the top only, as it stands on the line. */
  function bar(left: number, amount: number): string {
    const top = y(amount)
    const radius = Math.min(3, PLOT.bottom - top)
    return `M${left} ${PLOT.bottom}V${top + radius}q0 ${-radius} ${radius} ${-radius}h${barWidth - 2 * radius}q${radius} 0 ${radius} ${radius}V${PLOT.bottom}Z`
  }

  function selectAt(event: PointerEvent<SVGSVGElement>) {
    const { left, width } = event.currentTarget.getBoundingClientRect()
    const index = Math.floor((((event.clientX - left) / width) * WIDTH - PLOT.left) / SLOT)
    setSelectedMonth(slots[Math.min(Math.max(index, 0), MONTHS - 1)].month)
  }

  function handleKeyDown(event: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    const next = step && slots[slots.indexOf(selected) + step]
    if (next) setSelectedMonth(next.month)
  }

  const describe = (entry?: MonthConsumption) =>
    entry ? formatConsumption(entry.amount, unit) : 'keine Angabe'
  const note = selected.current && monthNote(selected.current)

  return (
    <figure className="px-4 py-3">
      <figcaption>
        <span className="font-heading text-xl font-medium">{describe(selected.current)}</span>
        <span className="ml-2 text-muted-foreground">
          {monthName(selected.month)}
          {note && ` (${note})`}
        </span>
        {hasBefore && (
          <span className="block text-sm text-muted-foreground">
            Im Vorjahr: {describe(selected.before)}
          </span>
        )}
      </figcaption>
      {/* The list of months below the chart has the same data as text. */}
      <svg
        role="slider"
        tabIndex={0}
        aria-label={`Verbrauch pro Monat, ${label}`}
        aria-valuemin={0}
        aria-valuemax={MONTHS - 1}
        aria-valuenow={slots.indexOf(selected)}
        aria-valuetext={`${monthName(selected.month)}: ${describe(selected.current)}`}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="mt-2 w-full cursor-pointer touch-pan-y rounded-md text-muted-foreground outline-none select-none focus-visible:ring-2 focus-visible:ring-ring"
        onKeyDown={handleKeyDown}
        onPointerDown={selectAt}
        onPointerMove={selectAt}
        onPointerLeave={(event) => event.pointerType === 'mouse' && setSelectedMonth(undefined)}
      >
        <rect
          x={PLOT.left + slots.indexOf(selected) * SLOT}
          y={PLOT.top}
          width={SLOT}
          height={PLOT.bottom - PLOT.top}
          className="fill-muted"
        />
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={PLOT.left}
              x2={PLOT.right}
              y1={y(tick)}
              y2={y(tick)}
              className="stroke-border"
            />
            <text
              x={PLOT.left - 8}
              y={y(tick)}
              textAnchor="end"
              dominantBaseline="central"
              className="fill-current text-[11px] tabular-nums"
            >
              {tick.toLocaleString('de-DE')}
            </text>
          </g>
        ))}
        {slots.map(({ month, current, before }, index) => {
          const center = PLOT.left + (index + 0.5) * SLOT
          const left = center - (hasBefore ? barWidth + GAP / 2 : barWidth / 2)
          return (
            <g key={month}>
              {before && <path d={bar(left, before.amount)} className="fill-muted-foreground/45" />}
              {current && (
                <path
                  d={bar(hasBefore ? center + GAP / 2 : left, current.amount)}
                  className="fill-primary"
                />
              )}
              <text
                x={center}
                y={HEIGHT - 8}
                textAnchor="middle"
                className="fill-current text-[11px]"
              >
                {formatDate(month, { month: 'narrow' })}
              </text>
            </g>
          )
        })}
      </svg>
      {hasBefore && (
        <p className="flex justify-center gap-4 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-xs bg-muted-foreground/45" />
            Vorjahr
          </span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-xs bg-primary" />
            Letzte 12 Monate
          </span>
        </p>
      )}
    </figure>
  )
}
