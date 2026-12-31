import {
  Cloud, CloudDrizzle, CloudFog, CloudHail, CloudLightning, CloudMoon, CloudRain, CloudSnow,
  CloudSun, type LucideIcon, Moon, Sun,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { type WeatherKind, weatherKind, weatherLabels } from '@/lib/weather'

const icons: Record<WeatherKind, LucideIcon> = {
  clear: Sun,
  partly: CloudSun,
  cloudy: Cloud,
  fog: CloudFog,
  drizzle: CloudDrizzle,
  rain: CloudRain,
  ice: CloudHail,
  snow: CloudSnow,
  thunder: CloudLightning,
}
const nightIcons: Partial<Record<WeatherKind, LucideIcon>> = { clear: Moon, partly: CloudMoon }

interface WeatherIconProps {
  code: number
  isNight?: boolean
  className?: string
}

export function WeatherIcon({ code, isNight, className }: WeatherIconProps) {
  const kind = weatherKind(code)
  const Icon = (isNight && nightIcons[kind]) || icons[kind]
  return (
    <Icon role="img" aria-label={weatherLabels[kind]} className={cn('size-5 shrink-0', className)} />
  )
}
