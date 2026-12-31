import { Ellipsis } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import type { NavItem } from '@/components/nav-items'
import { useNavItems } from '@/hooks/use-nav-items'
import { cn } from '@/lib/utils'

const barClass = (active: boolean) =>
  cn(
    'flex min-h-14 w-full flex-col items-center justify-center gap-1 text-xs text-muted-foreground md:min-h-11 md:flex-row md:justify-start md:gap-3 md:rounded-lg md:px-3 md:text-base',
    active && 'font-bold text-primary md:bg-secondary',
  )

/** A bar at the bottom on phones, a sidebar with the same items on larger screens. */
export function MainNav() {
  const { pathname } = useLocation()
  const { bar, more } = useNavItems()
  const isActive = ({ sections }: NavItem) =>
    sections.some((section) => pathname.startsWith(section))
  const isMorePage = pathname === '/more'

  const renderLink = (item: NavItem) => (
    <Link
      to={item.to}
      aria-current={isActive(item) ? 'page' : undefined}
      className={barClass(isActive(item))}
    >
      <item.icon aria-hidden className="size-5" />
      {item.label}
    </Link>
  )

  return (
    <nav
      aria-label="Hauptnavigation"
      className="sticky bottom-0 z-10 border-t bg-card pb-[env(safe-area-inset-bottom)] md:top-0 md:h-dvh md:w-52 md:shrink-0 md:overflow-y-auto md:border-t-0 md:border-r md:bg-transparent md:p-4"
    >
      <p className="mb-6 hidden items-center gap-2 font-semibold md:flex">
        <img src="/favicon.svg" alt="" className="size-10" />
        Homie
      </p>
      <ul className="grid auto-cols-fr grid-flow-col md:grid-flow-row md:gap-1">
        {bar.map((item) => (
          <li key={item.to}>{renderLink(item)}</li>
        ))}
        {more.length > 0 && (
          <li>
            <Link
              to="/more"
              aria-current={isMorePage ? 'page' : undefined}
              className={barClass(isMorePage || more.some(isActive))}
            >
              <Ellipsis aria-hidden className="size-5" />
              Mehr
            </Link>
          </li>
        )}
      </ul>
    </nav>
  )
}
