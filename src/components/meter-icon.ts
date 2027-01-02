import { Droplet, Flame, Gauge, Heater, type LucideIcon, ShowerHead, Zap } from 'lucide-react'
import type { MeterKind } from '@/lib/meter'

export const meterIcons: Record<MeterKind, LucideIcon> = {
  electricity: Zap,
  gas: Flame,
  water: Droplet,
  hot_water: ShowerHead,
  heat: Heater,
  other: Gauge,
}
