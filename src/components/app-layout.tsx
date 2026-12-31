import { CloudOff } from 'lucide-react'
import { useEffect } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router'
import { MainNav } from '@/components/main-nav'
import { NoAccess } from '@/components/no-access'
import { PullToRefresh } from '@/components/pull-to-refresh'
import { useLiveUpdates } from '@/hooks/use-live-updates'
import { useOnline } from '@/hooks/use-online'
import { useReportOnline } from '@/hooks/use-report-online'
import { useAccess } from '@/lib/access'
import { refreshSubscription } from '@/lib/push'
import { cn } from '@/lib/utils'

export function AppLayout() {
  useLiveUpdates()
  useReportOnline()
  const online = useOnline()
  // The chat fills the screen and scrolls itself, everything else scrolls the page.
  const { pathname } = useLocation()
  const fillsScreen = pathname === '/chat'
  const access = useAccess()
  const hasAccess = !access || access.status === 'ok' || pathname === '/admin'
  useEffect(() => {
    // Without a connection, the next start does it.
    refreshSubscription().catch(() => {})
  }, [])

  return (
    <div
      className={cn(
        'mx-auto flex max-w-4xl flex-col md:flex-row-reverse',
        fillsScreen ? 'h-dvh' : 'min-h-dvh',
      )}
    >
      <div className="flex min-h-0 min-w-0 flex-1 flex-col pt-[env(safe-area-inset-top)]">
        {!online && (
          <p
            role="status"
            className="flex items-center justify-center gap-2 bg-muted px-4 py-2 text-sm text-muted-foreground"
          >
            <CloudOff aria-hidden className="size-4 shrink-0" />
            Offline. Essensplanung und Rezepte lassen sich gerade nicht ändern.
          </p>
        )}
        <main
          className={cn(
            'mx-auto w-full max-w-2xl flex-1 px-4 pt-5',
            fillsScreen ? 'flex min-h-0 flex-col' : 'pb-8',
          )}
        >
          {hasAccess ? <Outlet /> : <NoAccess status={access.status} />}
        </main>
        {!fillsScreen && (
          <footer className="px-4 pb-6 text-center text-xs text-muted-foreground">
            <p className="opacity-60">Version {import.meta.env.APP_VERSION}</p>
          </footer>
        )}
      </div>
      <MainNav />
      <PullToRefresh />
      <ScrollRestoration />
    </div>
  )
}
