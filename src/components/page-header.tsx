import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { UserMenu } from '@/components/user-menu'
import { useAccess } from '@/lib/access'

interface PageHeaderProps {
  title: string
  /** Shows a back link instead of the user menu. */
  backTo?: string
  action?: ReactNode
}

export function PageHeader({ title, backTo, action }: PageHeaderProps) {
  const access = useAccess()
  // Without a household, the pages in the menu cannot be opened.
  const hasMenu = !backTo && (!access || access.status === 'ok')

  return (
    <header className="mb-4 flex min-h-11 items-center gap-1">
      {backTo && (
        <Button asChild variant="ghost" className="-ml-3 size-11">
          <Link to={backTo} aria-label="Zurück">
            <ChevronLeft aria-hidden className="size-6" />
          </Link>
        </Button>
      )}
      <h1 className="min-w-0 flex-1 truncate text-2xl font-semibold">{title}</h1>
      {action}
      {hasMenu && <UserMenu />}
    </header>
  )
}
