import type { KeyboardEvent, PointerEvent } from 'react'
import { formatFuelPrice } from '@/lib/fuel'
import { roundTicks } from '@/lib/step-chart'

const WIDTH = 320
const HEIGHT = 170
const PLOT = { left: 52, right: 304, top: 10, bottom: 144 }

export interface ChartPoint {
  key: string
  /** Below the chart, empty to leave it out. */
  tick: string
  /** Next to the price while selected. */
  title: string
  price?: number
}

interface FuelChartProps {
  label: string
  /** From old to new, at least one of them with a price. */
  points: ChartPoint[]
  /** One with a price. */
  selectedKey: string
  onSelect: (key: string) => void
  /** Also selects without a click. */
  selectOnHover?: boolean
}

/** A line through the prices, with a gap where one is missing. */
export function FuelChart({ label, points, selectedKey, onSelect, selectOnHover }: FuelChartProps) {
  const known = points.flatMap(({ price, ...point }, index) =>
    price === undefined ? [] : [{ ...point, price, index }],
  )
  const position = Math.max(
    known.findIndex(({ key }) => key === selectedKey),
    0,
  )
  const selected = known[position]
  const ticks = roundTicks(known.map(({ price }) => price))
  const [lowest, highest] = [ticks[0], ticks[ticks.length - 1]]

  const x = (index: number) => PLOT.left + (index / (points.length - 1)) * (PLOT.right - PLOT.left)
  const y = (price: number) =>
    PLOT.bottom - ((price - lowest) / (highest - lowest)) * (PLOT.bottom - PLOT.top)

  const line = known
    .map(({ index, price }, i) => {
      const isConnected = i > 0 && known[i - 1].index === index - 1
      return `${isConnected ? 'L' : 'M'}${x(index)} ${y(price)}`
    })
    .join('')

  function selectNearest(event: PointerEvent<SVGSVGElement>) {
    const { left, width } = event.currentTarget.getBoundingClientRect()
    const pointer = ((event.clientX - left) / width) * WIDTH
    const distance = ({ index }: { index: number }) => Math.abs(x(index) - pointer)
    onSelect(known.reduce((a, b) => (distance(b) < distance(a) ? b : a)).key)
  }

  function handleKeyDown(event: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    const next = step && known[position + step]
    if (next) onSelect(next.key)
  }

  return (
    <figure>
      <figcaption>
        <span className="font-heading text-xl font-medium">{formatFuelPrice(selected.price)}</span>
        <span className="ml-2 text-muted-foreground">{selected.title}</span>
      </figcaption>
      <svg
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={known.length - 1}
        aria-valuenow={position}
        aria-valuetext={`${selected.title}: ${formatFuelPrice(selected.price)}`}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="mt-2 w-full cursor-pointer touch-pan-y rounded-md text-muted-foreground outline-none select-none focus-visible:ring-2 focus-visible:ring-ring"
        onKeyDown={handleKeyDown}
        onPointerDown={selectNearest}
        onPointerMove={(event) => (selectOnHover || event.buttons > 0) && selectNearest(event)}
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
              x={PLOT.left - 10}
              y={y(tick)}
              textAnchor="end"
              dominantBaseline="central"
              className="fill-current text-[11px] tabular-nums"
            >
              {tick.toLocaleString('de-DE', { minimumFractionDigits: 2 })}
            </text>
          </g>
        ))}
        {points.map(({ key, tick }, index) => (
          <text
            key={key}
            x={x(index)}
            y={HEIGHT - 6}
            textAnchor="middle"
            className="fill-current text-[11px]"
          >
            {tick}
          </text>
        ))}
        <line
          x1={x(selected.index)}
          x2={x(selected.index)}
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
        {known.map((point) => (
          <circle
            key={point.key}
            cx={x(point.index)}
            cy={y(point.price)}
            r={point === selected ? 6 : 4}
            strokeWidth={2}
            className="fill-primary stroke-popover"
          />
        ))}
      </svg>
    </figure>
  )
}
