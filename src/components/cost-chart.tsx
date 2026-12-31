import { type PointerEvent, useState } from 'react'
import { formatDate, formatLongDate } from '@/lib/dates'
import { formatEuros } from '@/lib/euros'
import type { HomeCost } from '@/lib/home'
import { datePosition, onePerDay, roundTicks } from '@/lib/step-chart'

const WIDTH = 320
const HEIGHT = 170
const PLOT = { left: 44, right: 312, top: 10, bottom: 144 }

const shortDate = (date: string) =>
  formatDate(date, { day: 'numeric', month: 'short', year: '2-digit' })

interface CostChartProps {
  label: string
  /** At least one, the current one first. */
  history: HomeCost[]
  today: string
}

/** A stepped line, as an amount applies until the next one. */
export function CostChart({ label, history, today }: CostChartProps) {
  const [selectedId, setSelectedId] = useState<string>()
  const costs = onePerDay(history)
  const current = costs[costs.length - 1]
  const selected = costs.find(({ id }) => id === selectedId) ?? current
  const firstDate = costs[0].date
  const ticks = roundTicks(costs.map(({ amount }) => amount))
  const [lowest, highest] = [ticks[0], ticks[ticks.length - 1]]

  const x = (date: string) =>
    PLOT.left + datePosition(date, firstDate, today) * (PLOT.right - PLOT.left)
  const y = (amount: number) =>
    PLOT.bottom - ((amount - lowest) / (highest - lowest)) * (PLOT.bottom - PLOT.top)

  const steps = costs.slice(1).map(({ date, amount }) => `H${x(date)}V${y(amount)}`)
  const line = `M${x(firstDate)} ${y(costs[0].amount)}${steps.join('')}H${PLOT.right}`

  function selectNearest(event: PointerEvent<SVGSVGElement>) {
    const { left, width } = event.currentTarget.getBoundingClientRect()
    const pointer = ((event.clientX - left) / width) * WIDTH
    const distance = ({ date }: HomeCost) => Math.abs(x(date) - pointer)
    setSelectedId(costs.reduce((a, b) => (distance(b) < distance(a) ? b : a)).id)
  }

  return (
    <figure>
      <figcaption>
        <span className="font-heading text-xl font-medium">{formatEuros(selected.amount)}</span>
        <span className="ml-2 text-muted-foreground">ab {formatLongDate(selected.date)}</span>
      </figcaption>
      {/* The list of all amounts below the chart has the same data as text. */}
      <svg
        role="img"
        aria-label={`Verlauf ${label}`}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="mt-2 w-full touch-pan-y text-muted-foreground select-none"
        onPointerDown={selectNearest}
        onPointerMove={selectNearest}
        onPointerLeave={(event) => event.pointerType === 'mouse' && setSelectedId(undefined)}
      >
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
        {firstDate !== today && (
          <text x={PLOT.left} y={HEIGHT - 6} className="fill-current text-[11px]">
            {shortDate(firstDate)}
          </text>
        )}
        <text x={PLOT.right} y={HEIGHT - 6} textAnchor="end" className="fill-current text-[11px]">
          Heute
        </text>
        <line
          x1={x(selected.date)}
          x2={x(selected.date)}
          y1={PLOT.top}
          y2={PLOT.bottom}
          className="stroke-input"
        />
        <path
          d={line}
          fill="none"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
          className="stroke-primary"
        />
        {costs.map((cost) => (
          <circle
            key={cost.id}
            cx={x(cost.date)}
            cy={y(cost.amount)}
            r={cost === selected ? 6 : 4}
            strokeWidth={2}
            className="fill-primary stroke-popover"
          />
        ))}
      </svg>
    </figure>
  )
}
